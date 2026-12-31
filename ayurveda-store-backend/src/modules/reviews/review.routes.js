/**
 * /api/v1/products/:identifier/reviews
 *
 * Mounted as a child of the product router, so `mergeParams` is required to
 * see `:identifier` from the parent path.
 */
import { Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess, sendCreated } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import { optionalAuth } from '../../middleware/auth.js';
import { writeLimiter } from '../../middleware/rate-limit.js';
import * as reviewService from './review.service.js';
import * as productService from '../products/product.service.js';

const router = Router({ mergeParams: true });

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Rating must be 1-5').max(5, 'Rating must be 1-5'),
  title: z.string().trim().max(150).optional(),
  body: z.string().trim().min(10, 'Please write at least 10 characters').max(5000),
  authorName: z.string().trim().min(2, 'Name is required').max(100).optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/** GET .../reviews */
router.get(
  '/',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const product = await productService.getProduct(req.params.identifier);
    const { reviews, meta } = await reviewService.listProductReviews(product.id, req.validatedQuery);
    return sendSuccess(res, reviews, { meta });
  }),
);

/**
 * POST .../reviews
 *
 * Open to guests (they must supply a name); signed-in users get their account
 * name and a verified-purchase check automatically.
 */
router.post(
  '/',
  writeLimiter,
  optionalAuth,
  validate({ body: createReviewSchema }),
  asyncHandler(async (req, res) => {
    const product = await productService.getProduct(req.params.identifier);

    const authorName =
      req.body.authorName ??
      (req.user ? `${req.user.first_name} ${req.user.last_name}`.trim() : null);

    if (!authorName) {
      return res.status(422).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A name is required to post a review.' },
      });
    }

    const review = await reviewService.createReview(product.id, {
      userId: req.user?.id ?? null,
      authorName,
      rating: req.body.rating,
      title: req.body.title,
      body: req.body.body,
    });

    return sendCreated(res, {
      review,
      message: 'Thanks! Your review will appear once it has been approved.',
    });
  }),
);

/** POST .../reviews/:reviewId/helpful */
router.post(
  '/:reviewId/helpful',
  validate({ params: z.object({ identifier: z.string(), reviewId: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    return sendSuccess(res, await reviewService.markHelpful(req.params.reviewId));
  }),
);

export default router;
