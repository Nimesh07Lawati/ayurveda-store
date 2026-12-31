/**
 * /api/v1/products  (public, read-only)
 *
 * Writes live in the CMS routes — the storefront API never mutates the
 * catalogue.
 */
import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import * as controller from './product.controller.js';
import { productQuerySchema, slugOrIdParam } from './product.schema.js';
import reviewRouter from '../reviews/review.routes.js';

const router = Router();

// Static segments must be declared before `/:identifier`, or "featured" would
// be read as a product slug.
router.get('/featured', controller.listFeatured);
router.get('/facets', controller.getFacets);
router.get('/', validate({ query: productQuerySchema }), controller.listProducts);

router.get('/:identifier', validate({ params: slugOrIdParam }), controller.getProduct);
router.get('/:identifier/related', validate({ params: slugOrIdParam }), controller.getRelated);

// Reviews are nested under a product: /api/v1/products/:identifier/reviews
router.use('/:identifier/reviews', reviewRouter);

export default router;
