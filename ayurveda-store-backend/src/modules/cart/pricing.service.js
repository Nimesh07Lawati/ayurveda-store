/**
 * Order pricing.
 *
 * This is the single source of truth for how a basket becomes a bill. Both
 * the cart preview and the real checkout call `calculateTotals`, which is the
 * only way to guarantee the number shown in the cart is the number charged.
 *
 * Order of operations matters and is fixed:
 *   1. subtotal  = sum(unit_price * quantity)
 *   2. discount  = coupon applied to the subtotal (capped)
 *   3. tax       = tax% of (subtotal - discount)   <- tax follows the discount
 *   4. shipping  = flat rate, waived above the free-shipping threshold
 *                  (threshold tested against the *discounted* subtotal, so a
 *                  coupon can drop an order below free shipping)
 *   5. total     = subtotal - discount + tax + shipping
 *
 * Every amount is rounded to 2 decimal places at the point it is produced, so
 * the stored figures satisfy the `orders_total_balances` CHECK constraint
 * exactly rather than approximately.
 */
import env from '../../config/env.js';
import { queryOne } from '../../config/db.js';
import { BadRequestError } from '../../utils/errors.js';

/** Round to 2dp without floating-point surprises (0.1 + 0.2 style drift). */
export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Look up a coupon and confirm it may be used for this subtotal and user.
 *
 * @param {string} code
 * @param {number} subtotal
 * @param {string|null} userId
 * @returns {Promise<{ coupon: object, discount: number }>}
 */
export async function resolveCoupon(code, subtotal, userId = null) {
  const coupon = await queryOne(
    `SELECT * FROM coupons WHERE upper(code) = upper($1)`,
    [code],
  );

  if (!coupon) throw new BadRequestError('That coupon code is not valid.');
  if (!coupon.is_active) throw new BadRequestError('That coupon is no longer active.');

  const now = new Date();
  if (new Date(coupon.starts_at) > now) throw new BadRequestError('That coupon is not active yet.');
  if (coupon.expires_at && new Date(coupon.expires_at) < now) {
    throw new BadRequestError('That coupon has expired.');
  }
  if (coupon.usage_limit !== null && coupon.times_used >= coupon.usage_limit) {
    throw new BadRequestError('That coupon has reached its usage limit.');
  }
  if (subtotal < Number(coupon.min_order_amount)) {
    throw new BadRequestError(
      `Spend at least ${env.store.currencySymbol}${coupon.min_order_amount} to use this coupon.`,
    );
  }

  // Per-user cap: count completed orders that already used this code.
  if (userId && coupon.usage_limit_per_user > 0) {
    const used = await queryOne(
      `SELECT COUNT(*)::int AS count
         FROM orders
        WHERE user_id = $1
          AND upper(coupon_code) = upper($2)
          AND status NOT IN ('cancelled', 'refunded')`,
      [userId, code],
    );
    if (used.count >= coupon.usage_limit_per_user) {
      throw new BadRequestError('You have already used this coupon.');
    }
  }

  return { coupon, discount: discountFor(coupon, subtotal) };
}

/** Compute the discount a coupon yields against a subtotal. */
export function discountFor(coupon, subtotal) {
  const raw =
    coupon.discount_type === 'percentage'
      ? (subtotal * Number(coupon.discount_value)) / 100
      : Number(coupon.discount_value);

  const capped = coupon.max_discount_amount !== null
    ? Math.min(raw, Number(coupon.max_discount_amount))
    : raw;

  // A discount can never exceed the subtotal — the CHECK constraint on
  // `orders` enforces the same rule at the database level.
  return money(Math.min(capped, subtotal));
}

/**
 * Turn priced line items into a full set of totals.
 *
 * @param {Array<{ unitPrice: number, quantity: number }>} items
 * @param {object} [options]
 * @param {object|null} [options.coupon]  Already-validated coupon row.
 * @returns {{ subtotal, discountAmount, taxAmount, shippingAmount, totalAmount, currency, freeShippingApplied }}
 */
export function calculateTotals(items, { coupon = null } = {}) {
  const subtotal = money(
    items.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0),
  );

  const discountAmount = coupon ? discountFor(coupon, subtotal) : 0;
  const taxableBase = money(subtotal - discountAmount);
  const taxAmount = money((taxableBase * env.store.taxPercent) / 100);

  const qualifiesForFreeShipping =
    subtotal > 0 && taxableBase >= env.store.freeShippingThreshold;
  const shippingAmount = subtotal === 0 || qualifiesForFreeShipping ? 0 : money(env.store.shippingFlatRate);

  const totalAmount = money(subtotal - discountAmount + taxAmount + shippingAmount);

  return {
    subtotal,
    discountAmount,
    taxAmount,
    shippingAmount,
    totalAmount,
    currency: env.store.currency,
    taxPercent: env.store.taxPercent,
    freeShippingApplied: qualifiesForFreeShipping,
    freeShippingThreshold: env.store.freeShippingThreshold,
    amountToFreeShipping: qualifiesForFreeShipping ? 0 : money(env.store.freeShippingThreshold - taxableBase),
  };
}

export default { money, resolveCoupon, discountFor, calculateTotals };
