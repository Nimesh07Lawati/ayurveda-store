/**
 * /api/v1/categories  (public, read-only)
 */
import { Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import * as categoryService from './category.service.js';
import * as productService from '../products/product.service.js';
import { productQuerySchema } from '../products/product.schema.js';

const router = Router();

/** GET /api/v1/categories — flat list plus a nested tree. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeEmpty = req.query.includeEmpty !== 'false';
    const { flat, tree } = await categoryService.listCategories({ includeEmpty });
    return sendSuccess(res, { categories: flat, tree });
  }),
);

/** GET /api/v1/categories/:identifier */
router.get(
  '/:identifier',
  validate({ params: z.object({ identifier: z.string().trim().min(1).max(120) }) }),
  asyncHandler(async (req, res) => {
    return sendSuccess(res, await categoryService.getCategory(req.params.identifier));
  }),
);

/** GET /api/v1/categories/:identifier/products */
router.get(
  '/:identifier/products',
  validate({
    params: z.object({ identifier: z.string().trim().min(1).max(120) }),
    query: productQuerySchema,
  }),
  asyncHandler(async (req, res) => {
    const category = await categoryService.getCategory(req.params.identifier);
    const { products, meta } = await productService.listProducts({
      ...req.validatedQuery,
      category: category.slug,
    });
    return sendSuccess(res, { category, products }, { meta });
  }),
);

export default router;
