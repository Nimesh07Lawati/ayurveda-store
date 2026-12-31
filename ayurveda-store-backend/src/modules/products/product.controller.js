/**
 * Public product endpoints.
 */
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess } from '../../utils/response.js';
import * as productService from './product.service.js';

/** GET /api/v1/products */
export const listProducts = asyncHandler(async (req, res) => {
  const { products, meta } = await productService.listProducts(req.validatedQuery);
  return sendSuccess(res, products, { meta });
});

/** GET /api/v1/products/featured */
export const listFeatured = asyncHandler(async (req, res) => {
  const { products } = await productService.listProducts({ featured: true, limit: 8, sort: 'rating' });
  return sendSuccess(res, products);
});

/** GET /api/v1/products/facets — filter bounds for the sidebar UI. */
export const getFacets = asyncHandler(async (_req, res) => {
  return sendSuccess(res, await productService.getCatalogFacets());
});

/** GET /api/v1/products/:identifier — slug or id. */
export const getProduct = asyncHandler(async (req, res) => {
  const product = await productService.getProduct(req.params.identifier);
  // Counting a view must never delay or fail the response.
  void productService.incrementViewCount(product.id);
  return sendSuccess(res, product);
});

/** GET /api/v1/products/:identifier/related */
export const getRelated = asyncHandler(async (req, res) => {
  const product = await productService.getProduct(req.params.identifier);
  return sendSuccess(res, await productService.getRelatedProducts(product.id));
});

export default { listProducts, listFeatured, getFacets, getProduct, getRelated };
