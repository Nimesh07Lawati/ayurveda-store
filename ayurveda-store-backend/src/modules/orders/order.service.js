/**
 * Orders and checkout.
 *
 * `placeOrder` is the most safety-critical function in the codebase. It runs
 * as a single transaction that must hold five invariants together:
 *
 *   1. Stock is never oversold, even if two customers check out the last unit
 *      at the same instant.
 *   2. The totals written to `orders` are recomputed server-side from live
 *      prices — the client's numbers are never trusted.
 *   3. Product details are snapshotted into `order_items`, so later catalogue
 *      edits cannot rewrite order history.
 *   4. Coupon usage is counted exactly once.
 *   5. The cart is emptied only if everything above succeeded.
 *
 * The concurrency guarantee comes from `SELECT ... FOR UPDATE`: the rows for
 * every product in the cart are locked in a deterministic order (by id) before
 * stock is checked. A second checkout for the same product blocks until the
 * first commits, then re-reads the decremented stock and fails cleanly instead
 * of overselling. Ordering by id is what prevents two concurrent carts holding
 * overlapping products from deadlocking each other.
 */
import { query, queryOne, queryMany, withTransaction } from '../../config/db.js';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../utils/errors.js';
import logger from '../../utils/logger.js';
import { calculateTotals, resolveCoupon, money } from '../cart/pricing.service.js';
import { parsePagination, buildPaginationMeta } from '../../utils/pagination.js';

/** Statuses an order can move to from each status. */
const ALLOWED_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

/**
 * Place an order from the contents of a cart.
 *
 * @param {object} params
 * @param {object} params.cart       The cart row being checked out.
 * @param {string|null} params.userId
 * @param {object} params.checkout   Validated checkout payload (contact + address).
 * @returns {Promise<object>} The created order with its items.
 */
export async function placeOrder({ cart, userId = null, checkout }) {
  return withTransaction(async (client) => {
    // ── 1. Read the cart's lines and lock the products ───────────────────────
    // Locking in a deterministic (id) order avoids deadlocks between
    // concurrent checkouts whose carts overlap.
    const { rows: lines } = await client.query(
      `SELECT ci.product_id, ci.quantity
         FROM cart_items ci
        WHERE ci.cart_id = $1
        ORDER BY ci.product_id`,
      [cart.id],
    );

    if (lines.length === 0) throw new BadRequestError('Your cart is empty.');

    const productIds = lines.map((line) => line.product_id);

    const { rows: products } = await client.query(
      `SELECT id, name, slug, sku, price, stock_quantity, track_inventory, allow_backorder, is_active
         FROM products
        WHERE id = ANY($1)
        ORDER BY id
        FOR UPDATE`,
      [productIds],
    );

    const productById = new Map(products.map((product) => [product.id, product]));

    // ── 2. Validate availability against the locked rows ─────────────────────
    const items = [];
    for (const line of lines) {
      const product = productById.get(line.product_id);

      if (!product) throw new BadRequestError('A product in your cart no longer exists.');
      if (!product.is_active) throw new BadRequestError(`"${product.name}" is no longer available.`);

      if (product.track_inventory && !product.allow_backorder && product.stock_quantity < line.quantity) {
        throw new BadRequestError(
          product.stock_quantity === 0
            ? `"${product.name}" sold out while you were checking out.`
            : `Only ${product.stock_quantity} of "${product.name}" left — please reduce the quantity.`,
        );
      }

      items.push({
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        productSku: product.sku,
        unitPrice: Number(product.price),
        quantity: line.quantity,
      });
    }

    // ── 3. Re-validate the coupon and compute the bill server-side ───────────
    let coupon = null;
    if (cart.coupon_code) {
      const subtotal = money(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
      try {
        ({ coupon } = await resolveCoupon(cart.coupon_code, subtotal, userId));
      } catch (error) {
        // Refuse rather than silently charging full price: the customer saw a
        // discounted total on the cart page.
        throw new BadRequestError(`Coupon "${cart.coupon_code}" can no longer be applied: ${error.message}`);
      }
    }

    const totals = calculateTotals(items, { coupon });

    // ── 4. Write the order ───────────────────────────────────────────────────
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (
         user_id, payment_method, customer_email, customer_phone, customer_name,
         shipping_line1, shipping_line2, shipping_city, shipping_state,
         shipping_postal_code, shipping_country,
         subtotal, discount_amount, tax_amount, shipping_amount, total_amount,
         currency, coupon_code, customer_note
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        userId,
        checkout.paymentMethod,
        checkout.email,
        checkout.phone,
        checkout.fullName,
        checkout.line1,
        checkout.line2 ?? null,
        checkout.city,
        checkout.state ?? null,
        checkout.postalCode ?? null,
        checkout.country ?? 'Nepal',
        totals.subtotal,
        totals.discountAmount,
        totals.taxAmount,
        totals.shippingAmount,
        totals.totalAmount,
        totals.currency,
        coupon?.code ?? null,
        checkout.note ?? null,
      ],
    );
    const order = orderRows[0];

    // ── 5. Snapshot the lines, then decrement stock ──────────────────────────
    for (const item of items) {
      const image = await client.query(
        `SELECT url FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order LIMIT 1`,
        [item.productId],
      );

      await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_name, product_slug, product_sku,
           product_image, unit_price, quantity, line_total
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          order.id,
          item.productId,
          item.productName,
          item.productSlug,
          item.productSku,
          image.rows[0]?.url ?? null,
          item.unitPrice,
          item.quantity,
          money(item.unitPrice * item.quantity),
        ],
      );

      await client.query(
        `UPDATE products
            SET stock_quantity = GREATEST(0, stock_quantity - $1),
                units_sold = units_sold + $1
          WHERE id = $2`,
        [item.quantity, item.productId],
      );
    }

    // ── 6. Count the coupon use, then empty the cart ─────────────────────────
    if (coupon) {
      await client.query('UPDATE coupons SET times_used = times_used + 1 WHERE id = $1', [coupon.id]);
    }

    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);
    await client.query('UPDATE carts SET coupon_code = NULL WHERE id = $1', [cart.id]);

    // Record the opening status explicitly; the trigger only fires on changes.
    await client.query(
      `INSERT INTO order_status_history (order_id, from_status, to_status, note)
       VALUES ($1, NULL, 'pending', 'Order placed')`,
      [order.id],
    );

    logger.info('Order placed', {
      orderId: order.id,
      orderNumber: order.order_number,
      total: order.total_amount,
      itemCount: items.length,
    });

    return { ...order, items };
  });
}

/** An order with its line items and status history. */
export async function getOrder(orderId, { userId = null, isStaff = false } = {}) {
  const order = await queryOne('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!order) throw new NotFoundError('Order');

  // Customers may only read their own orders.
  if (!isStaff && order.user_id !== userId) {
    throw new ForbiddenError('You can only view your own orders.');
  }

  const [items, history] = await Promise.all([
    queryMany('SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at', [orderId]),
    queryMany(
      `SELECT h.*, u.first_name, u.last_name
         FROM order_status_history h
         LEFT JOIN users u ON u.id = h.changed_by
        WHERE h.order_id = $1
        ORDER BY h.created_at`,
      [orderId],
    ),
  ]);

  return { ...order, items, history };
}

/** Look an order up by its public number — used by the guest tracking page. */
export async function getOrderByNumber(orderNumber, email) {
  const order = await queryOne(
    'SELECT * FROM orders WHERE order_number = $1 AND lower(customer_email) = lower($2)',
    [orderNumber, email],
  );
  if (!order) throw new NotFoundError('Order');

  const items = await queryMany('SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at', [order.id]);
  return { ...order, items };
}

/** A customer's order history. */
export async function listUserOrders(userId, options = {}) {
  const pagination = parsePagination(options, 10);

  const [countRow, orders] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS total FROM orders WHERE user_id = $1', [userId]),
    queryMany(
      `SELECT o.*,
              (SELECT COUNT(*)::int FROM order_items WHERE order_id = o.id) AS item_count
         FROM orders o
        WHERE o.user_id = $1
        ORDER BY o.placed_at DESC
        LIMIT $2 OFFSET $3`,
      [userId, pagination.limit, pagination.offset],
    ),
  ]);

  return { orders, meta: buildPaginationMeta(pagination, countRow.total) };
}

/** Admin order list with status/search filters. */
export async function listOrders(options = {}) {
  const pagination = parsePagination(options, 20);
  const conditions = [];
  const params = [];

  if (options.status) {
    params.push(options.status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (options.paymentStatus) {
    params.push(options.paymentStatus);
    conditions.push(`o.payment_status = $${params.length}`);
  }
  if (options.search) {
    params.push(`%${options.search}%`);
    conditions.push(
      `(o.order_number ILIKE $${params.length} OR o.customer_email ILIKE $${params.length} OR o.customer_name ILIKE $${params.length})`,
    );
  }
  if (options.from) {
    params.push(options.from);
    conditions.push(`o.placed_at >= $${params.length}`);
  }
  if (options.to) {
    params.push(options.to);
    conditions.push(`o.placed_at <= $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = await queryOne(`SELECT COUNT(*)::int AS total FROM orders o ${where}`, params);

  const orders = await queryMany(
    `SELECT o.*,
            (SELECT COUNT(*)::int FROM order_items WHERE order_id = o.id) AS item_count
       FROM orders o
       ${where}
      ORDER BY o.placed_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, pagination.offset],
  );

  return { orders, meta: buildPaginationMeta(pagination, countRow.total) };
}

/**
 * Move an order to a new status.
 *
 * Illegal jumps (e.g. delivered -> pending) are rejected rather than recorded;
 * cancelling returns the reserved stock to the catalogue.
 */
export async function updateOrderStatus(orderId, nextStatus, { note, changedBy } = {}) {
  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) throw new NotFoundError('Order');

    if (order.status === nextStatus) return order;

    const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestError(
        `An order that is "${order.status}" cannot become "${nextStatus}". Allowed: ${allowed.join(', ') || 'none'}.`,
      );
    }

    // Returning stock on cancellation keeps the catalogue honest.
    if (['cancelled', 'refunded'].includes(nextStatus)) {
      await client.query(
        `UPDATE products p
            SET stock_quantity = p.stock_quantity + oi.quantity,
                units_sold = GREATEST(0, p.units_sold - oi.quantity)
           FROM order_items oi
          WHERE oi.order_id = $1 AND oi.product_id = p.id`,
        [orderId],
      );
    }

    const { rows: updated } = await client.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [nextStatus, orderId],
    );

    // The trigger wrote the history row; enrich it with who and why.
    await client.query(
      `UPDATE order_status_history
          SET note = COALESCE($1, note), changed_by = $2
        WHERE id = (
          SELECT id FROM order_status_history
           WHERE order_id = $3 ORDER BY created_at DESC LIMIT 1
        )`,
      [note ?? null, changedBy ?? null, orderId],
    );

    logger.info('Order status changed', {
      orderId,
      orderNumber: order.order_number,
      from: order.status,
      to: nextStatus,
    });

    return updated[0];
  });
}

/** Record payment state and reference (gateway callback or manual COD entry). */
export async function updatePaymentStatus(orderId, paymentStatus, reference = null) {
  const order = await queryOne(
    `UPDATE orders
        SET payment_status = $1,
            payment_reference = COALESCE($2, payment_reference)
      WHERE id = $3
      RETURNING *`,
    [paymentStatus, reference, orderId],
  );
  if (!order) throw new NotFoundError('Order');
  return order;
}

export async function setTrackingNumber(orderId, trackingNumber) {
  const order = await queryOne('UPDATE orders SET tracking_number = $1 WHERE id = $2 RETURNING *', [
    trackingNumber,
    orderId,
  ]);
  if (!order) throw new NotFoundError('Order');
  return order;
}

export async function setAdminNote(orderId, note) {
  await query('UPDATE orders SET admin_note = $1 WHERE id = $2', [note, orderId]);
}

/** Which statuses the CMS should offer for an order in its current state. */
export const allowedNextStatuses = (status) => ALLOWED_TRANSITIONS[status] ?? [];

export default {
  placeOrder,
  getOrder,
  getOrderByNumber,
  listUserOrders,
  listOrders,
  updateOrderStatus,
  updatePaymentStatus,
  setTrackingNumber,
  setAdminNote,
  allowedNextStatuses,
};
