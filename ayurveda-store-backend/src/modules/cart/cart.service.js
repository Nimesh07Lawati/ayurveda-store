/**
 * Shopping cart.
 *
 * A cart is owned either by a signed-in user or by an anonymous visitor
 * holding an opaque `session_token` cookie. `resolveCart` hides that
 * distinction from callers: it returns the caller's cart, creating one on
 * first use.
 *
 * Line items store only product_id and quantity. Prices are joined live from
 * `products` on every read, so a price edited in the CMS is reflected in open
 * carts immediately — there is no stale snapshot to reconcile at checkout.
 */
import crypto from 'node:crypto';
import { query, queryOne, queryMany, withTransaction } from '../../config/db.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import logger from '../../utils/logger.js';
import { calculateTotals, resolveCoupon } from './pricing.service.js';

/** Items joined with the product fields the cart UI needs. */
const CART_ITEM_QUERY = `
  SELECT ci.id,
         ci.quantity,
         p.id            AS product_id,
         p.slug,
         p.name,
         p.price,
         p.compare_at_price,
         p.stock_quantity,
         p.track_inventory,
         p.allow_backorder,
         p.is_active,
         p.unit_label,
         COALESCE(pi.url, (
           SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1
         )) AS image_url
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary
   WHERE ci.cart_id = $1
   ORDER BY ci.created_at
`;

/** Generate the opaque token stored in a guest's cart cookie. */
export const newSessionToken = () => crypto.randomBytes(24).toString('hex');

/**
 * Find (or create) the cart belonging to this request.
 *
 * @param {{ userId?: string|null, sessionToken?: string|null }} owner
 * @param {{ create?: boolean }} [options]
 * @returns {Promise<object|null>} The cart row, or null when it does not exist
 *                                 and `create` is false.
 */
export async function resolveCart({ userId = null, sessionToken = null }, { create = true } = {}) {
  if (!userId && !sessionToken) {
    throw new BadRequestError('A cart requires either a signed-in user or a session token.');
  }

  const existing = userId
    ? await queryOne('SELECT * FROM carts WHERE user_id = $1', [userId])
    : await queryOne('SELECT * FROM carts WHERE session_token = $1', [sessionToken]);

  if (existing || !create) return existing;

  // ON CONFLICT guards the race where two requests from the same visitor
  // arrive together and both find no cart.
  return queryOne(
    userId
      ? `INSERT INTO carts (user_id) VALUES ($1)
         ON CONFLICT (user_id) WHERE user_id IS NOT NULL DO UPDATE SET updated_at = now()
         RETURNING *`
      : `INSERT INTO carts (session_token) VALUES ($1)
         ON CONFLICT (session_token) WHERE session_token IS NOT NULL DO UPDATE SET updated_at = now()
         RETURNING *`,
    [userId ?? sessionToken],
  );
}

/**
 * Build the full cart payload: items, per-line totals and order totals.
 *
 * Each item carries `availableStock` and `exceedsStock` so the frontend can
 * disable checkout and explain why without a second request.
 */
export async function getCartDetail(cart) {
  if (!cart) {
    return { id: null, items: [], itemCount: 0, totals: calculateTotals([]), coupon: null, issues: [] };
  }

  const rows = await queryMany(CART_ITEM_QUERY, [cart.id]);

  const items = rows.map((row) => {
    const inStock = !row.track_inventory || row.allow_backorder || row.stock_quantity >= row.quantity;
    return {
      id: row.id,
      productId: row.product_id,
      slug: row.slug,
      name: row.name,
      imageUrl: row.image_url,
      unitPrice: Number(row.price),
      compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price),
      unitLabel: row.unit_label,
      quantity: row.quantity,
      lineTotal: Number(row.price) * row.quantity,
      availableStock: row.track_inventory ? row.stock_quantity : null,
      exceedsStock: !inStock,
      isActive: row.is_active,
    };
  });

  // Anything that blocks checkout, surfaced as readable messages.
  const issues = [];
  for (const item of items) {
    if (!item.isActive) issues.push(`"${item.name}" is no longer available.`);
    else if (item.exceedsStock) {
      issues.push(`Only ${item.availableStock} of "${item.name}" left in stock.`);
    }
  }

  // An invalid coupon on the cart is dropped rather than failing the read:
  // the cart must still render if a coupon expired while it sat open.
  let coupon = null;
  let couponError = null;
  if (cart.coupon_code) {
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    try {
      ({ coupon } = await resolveCoupon(cart.coupon_code, subtotal, cart.user_id));
    } catch (error) {
      couponError = error.message;
    }
  }

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    distinctItemCount: items.length,
    totals: calculateTotals(items, { coupon }),
    coupon: coupon
      ? { code: coupon.code, description: coupon.description, discountType: coupon.discount_type, discountValue: Number(coupon.discount_value) }
      : null,
    couponError,
    issues,
    canCheckout: items.length > 0 && issues.length === 0,
  };
}

/**
 * Add a product, or increase its quantity if already present.
 *
 * Stock is checked against the *resulting* quantity, not the delta, so
 * repeatedly adding one at a time cannot sneak past the limit.
 */
export async function addItem(cart, productId, quantity = 1) {
  const product = await queryOne(
    'SELECT id, name, stock_quantity, track_inventory, allow_backorder, is_active FROM products WHERE id = $1',
    [productId],
  );

  if (!product) throw new NotFoundError('Product');
  if (!product.is_active) throw new BadRequestError('That product is not available right now.');

  const existing = await queryOne('SELECT quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2', [
    cart.id,
    productId,
  ]);
  const resultingQuantity = (existing?.quantity ?? 0) + quantity;

  if (product.track_inventory && !product.allow_backorder && resultingQuantity > product.stock_quantity) {
    throw new BadRequestError(
      product.stock_quantity === 0
        ? `"${product.name}" is out of stock.`
        : `Only ${product.stock_quantity} of "${product.name}" available.`,
    );
  }

  await query(
    `INSERT INTO cart_items (cart_id, product_id, quantity)
     VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, product_id)
     DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity, updated_at = now()`,
    [cart.id, productId, quantity],
  );

  await touchCart(cart.id);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

/** Set an item's quantity outright; 0 removes it. */
export async function updateItemQuantity(cart, itemId, quantity) {
  const item = await queryOne(
    `SELECT ci.id, ci.product_id, p.name, p.stock_quantity, p.track_inventory, p.allow_backorder
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
      WHERE ci.id = $1 AND ci.cart_id = $2`,
    [itemId, cart.id],
  );
  if (!item) throw new NotFoundError('Cart item');

  if (quantity <= 0) return removeItem(cart, itemId);

  if (item.track_inventory && !item.allow_backorder && quantity > item.stock_quantity) {
    throw new BadRequestError(`Only ${item.stock_quantity} of "${item.name}" available.`);
  }

  await query('UPDATE cart_items SET quantity = $1 WHERE id = $2', [quantity, itemId]);
  await touchCart(cart.id);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

export async function removeItem(cart, itemId) {
  const { rowCount } = await query('DELETE FROM cart_items WHERE id = $1 AND cart_id = $2', [itemId, cart.id]);
  if (rowCount === 0) throw new NotFoundError('Cart item');
  await touchCart(cart.id);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

export async function clearCart(cart) {
  await query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);
  await query('UPDATE carts SET coupon_code = NULL, updated_at = now() WHERE id = $1', [cart.id]);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

/** Attach a coupon after validating it against the current subtotal. */
export async function applyCoupon(cart, code) {
  const detail = await getCartDetail(cart);
  if (detail.items.length === 0) throw new BadRequestError('Add something to your cart before applying a coupon.');

  // Throws with a specific reason if the code is unusable.
  await resolveCoupon(code, detail.totals.subtotal, cart.user_id);

  await query('UPDATE carts SET coupon_code = $1, updated_at = now() WHERE id = $2', [code.toUpperCase(), cart.id]);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

export async function removeCoupon(cart) {
  await query('UPDATE carts SET coupon_code = NULL, updated_at = now() WHERE id = $1', [cart.id]);
  return getCartDetail(await queryOne('SELECT * FROM carts WHERE id = $1', [cart.id]));
}

const touchCart = (cartId) => query('UPDATE carts SET updated_at = now() WHERE id = $1', [cartId]);

/**
 * Fold a guest cart into the user's cart at login/registration.
 *
 * Quantities are summed when both carts hold the same product, then the guest
 * cart is deleted. Done in one transaction so a failure cannot leave the
 * visitor with two carts or none.
 *
 * @returns {Promise<boolean>} whether a merge actually happened
 */
export async function mergeGuestCartIntoUser(sessionToken, userId) {
  if (!sessionToken || !userId) return false;

  return withTransaction(async (client) => {
    const { rows: guestRows } = await client.query('SELECT * FROM carts WHERE session_token = $1', [sessionToken]);
    const guestCart = guestRows[0];
    if (!guestCart) return false;

    const { rows: userRows } = await client.query('SELECT * FROM carts WHERE user_id = $1', [userId]);
    let userCart = userRows[0];

    if (!userCart) {
      // No existing user cart: simply re-own the guest cart.
      const { rows } = await client.query(
        'UPDATE carts SET user_id = $1, session_token = NULL WHERE id = $2 RETURNING *',
        [userId, guestCart.id],
      );
      logger.info('Guest cart adopted by user', { userId, cartId: rows[0].id });
      return true;
    }

    await client.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       SELECT $1, product_id, quantity FROM cart_items WHERE cart_id = $2
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, 999), updated_at = now()`,
      [userCart.id, guestCart.id],
    );

    // Carry the guest's coupon over only if the user had none.
    if (guestCart.coupon_code && !userCart.coupon_code) {
      await client.query('UPDATE carts SET coupon_code = $1 WHERE id = $2', [guestCart.coupon_code, userCart.id]);
    }

    await client.query('DELETE FROM carts WHERE id = $1', [guestCart.id]);
    logger.info('Guest cart merged into user cart', { userId, cartId: userCart.id });
    return true;
  });
}

/** Housekeeping: delete anonymous carts untouched for 30 days. */
export async function purgeStaleGuestCarts() {
  const { rowCount } = await query(
    "DELETE FROM carts WHERE user_id IS NULL AND updated_at < now() - interval '30 days'",
  );
  return rowCount;
}

export default {
  resolveCart,
  getCartDetail,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  applyCoupon,
  removeCoupon,
  mergeGuestCartIntoUser,
  purgeStaleGuestCarts,
  newSessionToken,
};
