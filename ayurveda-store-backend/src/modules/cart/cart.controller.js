/**
 * Cart HTTP layer.
 *
 * Works for both signed-in users and guests. For a guest, the first request
 * that needs a cart mints a `session_token` and sets it as a cookie; every
 * later request is recognised by that cookie. `optionalAuth` on the routes is
 * what lets one set of handlers serve both.
 */
import env from '../../config/env.js';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess } from '../../utils/response.js';
import * as cartService from './cart.service.js';
import { cookieOptions } from '../auth/token.service.js';

const GUEST_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // matches the purge window

/**
 * Resolve the cart for this request, minting a guest cookie if needed.
 *
 * @param {boolean} create  When false, a guest with no cookie gets null back
 *                          instead of a freshly created empty cart — so a bare
 *                          GET never writes to the database.
 */
async function cartFor(req, res, { create = true } = {}) {
  if (req.user) {
    return cartService.resolveCart({ userId: req.user.id }, { create });
  }

  let sessionToken = req.cookies?.[env.auth.guestCartCookieName];

  if (!sessionToken) {
    if (!create) return null;
    sessionToken = cartService.newSessionToken();
    // Same options as the auth cookies, so a cross-domain storefront only has
    // to configure COOKIE_SAMESITE once.
    res.cookie(env.auth.guestCartCookieName, sessionToken, cookieOptions(GUEST_COOKIE_MAX_AGE));
  }

  return cartService.resolveCart({ sessionToken }, { create });
}

/** GET /api/v1/cart */
export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res, { create: false });
  return sendSuccess(res, await cartService.getCartDetail(cart));
});

/** POST /api/v1/cart/items */
export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  const { productId, quantity } = req.body;
  return sendSuccess(res, await cartService.addItem(cart, productId, quantity));
});

/** PATCH /api/v1/cart/items/:itemId */
export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  return sendSuccess(res, await cartService.updateItemQuantity(cart, req.params.itemId, req.body.quantity));
});

/** DELETE /api/v1/cart/items/:itemId */
export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  return sendSuccess(res, await cartService.removeItem(cart, req.params.itemId));
});

/** DELETE /api/v1/cart */
export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  return sendSuccess(res, await cartService.clearCart(cart));
});

/** POST /api/v1/cart/coupon */
export const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  return sendSuccess(res, await cartService.applyCoupon(cart, req.body.code));
});

/** DELETE /api/v1/cart/coupon */
export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await cartFor(req, res);
  return sendSuccess(res, await cartService.removeCoupon(cart));
});

export { cartFor };
export default { getCart, addItem, updateItem, removeItem, clearCart, applyCoupon, removeCoupon };
