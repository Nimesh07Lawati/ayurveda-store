/**
 * Product reviews.
 *
 * New reviews are held unapproved until an admin releases them, so the
 * storefront cannot be used as a spam surface. The `products.rating_average`
 * cache is maintained by a database trigger, so approving a review updates the
 * public score atomically with the approval itself.
 */
import { query, queryOne, queryMany } from '../../config/db.js';
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors.js';
import { parsePagination, buildPaginationMeta } from '../../utils/pagination.js';

/**
 * Create a review.
 *
 * `is_verified_purchase` is derived here, from the customer's delivered
 * orders, rather than accepted from the request — the badge has to mean
 * something.
 */
export async function createReview(productId, { userId, authorName, rating, title, body }) {
  const product = await queryOne('SELECT id, name FROM products WHERE id = $1 AND is_active', [productId]);
  if (!product) throw new NotFoundError('Product');

  if (userId) {
    const existing = await queryOne('SELECT id FROM reviews WHERE product_id = $1 AND user_id = $2', [
      productId,
      userId,
    ]);
    if (existing) throw new ConflictError('You have already reviewed this product.');
  }

  const verified = userId
    ? await queryOne(
        `SELECT 1
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
          WHERE oi.product_id = $1 AND o.user_id = $2 AND o.status = 'delivered'
          LIMIT 1`,
        [productId, userId],
      )
    : null;

  return queryOne(
    `INSERT INTO reviews (product_id, user_id, author_name, rating, title, body, is_verified_purchase, is_approved)
     VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
     RETURNING id, rating, title, body, author_name, is_approved, is_verified_purchase, created_at`,
    [productId, userId ?? null, authorName, rating, title ?? null, body ?? '', Boolean(verified)],
  );
}

/** Approved reviews for a product, newest first. */
export async function listProductReviews(productId, options = {}) {
  const pagination = parsePagination(options, 10);

  const [countRow, reviews] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS total FROM reviews WHERE product_id = $1 AND is_approved', [productId]),
    queryMany(
      `SELECT id, author_name, rating, title, body, is_verified_purchase,
              helpful_count, admin_reply, admin_replied_at, created_at
         FROM reviews
        WHERE product_id = $1 AND is_approved
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3`,
      [productId, pagination.limit, pagination.offset],
    ),
  ]);

  return { reviews, meta: buildPaginationMeta(pagination, countRow.total) };
}

/** Mark a review helpful. Anonymous and idempotency-free by design. */
export async function markHelpful(reviewId) {
  const review = await queryOne(
    'UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = $1 AND is_approved RETURNING id, helpful_count',
    [reviewId],
  );
  if (!review) throw new NotFoundError('Review');
  return review;
}

// ───────────────────────────── moderation ────────────────────────────────────

/** Admin queue: every review, filterable by approval state. */
export async function listAllReviews(options = {}) {
  const pagination = parsePagination(options, 20);
  const conditions = [];
  const params = [];

  if (options.status === 'pending') conditions.push('NOT r.is_approved');
  if (options.status === 'approved') conditions.push('r.is_approved');
  if (options.productId) {
    params.push(options.productId);
    conditions.push(`r.product_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = await queryOne(`SELECT COUNT(*)::int AS total FROM reviews r ${where}`, params);

  const reviews = await queryMany(
    `SELECT r.*, p.name AS product_name, p.slug AS product_slug
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       ${where}
      ORDER BY r.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, pagination.offset],
  );

  return { reviews, meta: buildPaginationMeta(pagination, countRow.total) };
}

export async function setApproval(reviewId, isApproved) {
  const review = await queryOne('UPDATE reviews SET is_approved = $1 WHERE id = $2 RETURNING *', [
    isApproved,
    reviewId,
  ]);
  if (!review) throw new NotFoundError('Review');
  return review;
}

export async function replyToReview(reviewId, reply) {
  if (!reply?.trim()) throw new BadRequestError('Reply cannot be empty.');
  const review = await queryOne(
    'UPDATE reviews SET admin_reply = $1, admin_replied_at = now() WHERE id = $2 RETURNING *',
    [reply.trim(), reviewId],
  );
  if (!review) throw new NotFoundError('Review');
  return review;
}

export async function deleteReview(reviewId) {
  const { rowCount } = await query('DELETE FROM reviews WHERE id = $1', [reviewId]);
  if (rowCount === 0) throw new NotFoundError('Review');
}

/** Count awaiting moderation — shown as a badge in the CMS sidebar. */
export async function pendingReviewCount() {
  const row = await queryOne('SELECT COUNT(*)::int AS count FROM reviews WHERE NOT is_approved');
  return row.count;
}

export default {
  createReview,
  listProductReviews,
  markHelpful,
  listAllReviews,
  setApproval,
  replyToReview,
  deleteReview,
  pendingReviewCount,
};
