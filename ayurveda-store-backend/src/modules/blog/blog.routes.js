/**
 * /api/v1/blog  (public, read-only)
 */
import { Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import * as blogService from './blog.service.js';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
  category: z.string().trim().max(120).optional(),
  tag: z.string().trim().max(60).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  featured: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

router.get('/categories', asyncHandler(async (_req, res) => sendSuccess(res, await blogService.listCategories())));
router.get('/tags', asyncHandler(async (_req, res) => sendSuccess(res, await blogService.listTags())));

router.get(
  '/',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const { posts, meta } = await blogService.listPosts(req.validatedQuery);
    return sendSuccess(res, posts, { meta });
  }),
);

router.get(
  '/:slug',
  validate({ params: z.object({ slug: z.string().trim().min(1).max(200) }) }),
  asyncHandler(async (req, res) => {
    const post = await blogService.getPost(req.params.slug);
    void blogService.incrementPostViews(post.id);
    return sendSuccess(res, post);
  }),
);

export default router;
