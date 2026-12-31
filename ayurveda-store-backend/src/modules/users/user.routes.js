/**
 * /api/v1/users — the signed-in customer's own address book and wishlist.
 *
 * Every route is scoped to `req.user.id`; there is no way to address another
 * customer's data through this router.
 */
import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';
import { addressSchema } from '../auth/auth.schema.js';

const router = Router();
router.use(requireAuth);

const idParam = z.object({ id: z.string().uuid('Invalid id') });

// ───────────────────────────── addresses ─────────────────────────────────────

router.get(
  '/addresses',
  asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await queryMany('SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at', [
        req.user.id,
      ]),
    ),
  ),
);

router.post(
  '/addresses',
  validate({ body: addressSchema }),
  asyncHandler(async (req, res) => {
    const a = req.body;
    const address = await queryOne(
      `INSERT INTO addresses (user_id, label, type, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        req.user.id, a.label, a.type, a.recipientName, a.phone, a.line1,
        a.line2 ?? null, a.city, a.state ?? null, a.postalCode ?? null, a.country, a.isDefault,
      ],
    );
    return sendCreated(res, address);
  }),
);

router.patch(
  '/addresses/:id',
  validate({ params: idParam, body: addressSchema.partial() }),
  asyncHandler(async (req, res) => {
    const columnFor = {
      label: 'label', type: 'type', recipientName: 'recipient_name', phone: 'phone',
      line1: 'line1', line2: 'line2', city: 'city', state: 'state',
      postalCode: 'postal_code', country: 'country', isDefault: 'is_default',
    };

    const assignments = [];
    const values = [];
    for (const [field, column] of Object.entries(columnFor)) {
      if (req.body[field] !== undefined) {
        values.push(req.body[field]);
        assignments.push(`${column} = $${values.length}`);
      }
    }
    if (assignments.length === 0) throw new NotFoundError('Nothing to update');

    values.push(req.params.id, req.user.id);
    const address = await queryOne(
      `UPDATE addresses SET ${assignments.join(', ')}
        WHERE id = $${values.length - 1} AND user_id = $${values.length}
        RETURNING *`,
      values,
    );
    if (!address) throw new NotFoundError('Address');
    return sendSuccess(res, address);
  }),
);

router.delete(
  '/addresses/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (rowCount === 0) throw new NotFoundError('Address');
    return sendNoContent(res);
  }),
);

// ───────────────────────────── wishlist ──────────────────────────────────────

router.get(
  '/wishlist',
  asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await queryMany(
        `SELECT w.id, w.created_at, p.id AS product_id, p.slug, p.name, p.price, p.compare_at_price,
                p.stock_quantity, p.track_inventory, p.rating_average, p.review_count,
                COALESCE(
                  (SELECT url FROM product_images WHERE product_id = p.id AND is_primary LIMIT 1),
                  (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1)
                ) AS image_url
           FROM wishlist_items w
           JOIN products p ON p.id = w.product_id
          WHERE w.user_id = $1 AND p.is_active
          ORDER BY w.created_at DESC`,
        [req.user.id],
      ),
    ),
  ),
);

router.post(
  '/wishlist',
  validate({ body: z.object({ productId: z.string().uuid('A valid productId is required') }) }),
  asyncHandler(async (req, res) => {
    // ON CONFLICT makes "add to wishlist" idempotent — tapping the heart twice
    // must not 409.
    await query(
      'INSERT INTO wishlist_items (user_id, product_id) VALUES ($1,$2) ON CONFLICT (user_id, product_id) DO NOTHING',
      [req.user.id, req.body.productId],
    );
    return sendCreated(res, { message: 'Added to your wishlist.' });
  }),
);

router.delete(
  '/wishlist/:productId',
  validate({ params: z.object({ productId: z.string().uuid('Invalid product id') }) }),
  asyncHandler(async (req, res) => {
    await query('DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2', [
      req.user.id,
      req.params.productId,
    ]);
    return sendNoContent(res);
  }),
);

export default router;
