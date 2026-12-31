/**
 * Auth HTTP layer.
 *
 * Token delivery is split deliberately:
 *   - the access token is returned in the JSON body, for the client to hold in
 *     memory and attach as a bearer header;
 *   - the refresh token is set as an httpOnly cookie, so JavaScript on the
 *     page (including injected XSS) cannot read it.
 *
 * That combination is why `/refresh` needs no request body at all.
 */
import env from '../../config/env.js';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response.js';
import { UnauthorizedError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import * as authService from './auth.service.js';
import * as tokenService from './token.service.js';
import { mergeGuestCartIntoUser } from '../cart/cart.service.js';

const refreshCookieMaxAge = env.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000;

/** Shape a user row for the client. */
const presentUser = (user) => ({
  id: user.id,
  email: user.email,
  firstName: user.first_name ?? user.firstName,
  lastName: user.last_name ?? user.lastName,
  phone: user.phone ?? null,
  role: user.role,
  avatarUrl: user.avatar_url ?? user.avatarUrl ?? null,
});

function setRefreshCookie(res, token) {
  res.cookie(env.auth.refreshCookieName, token, tokenService.cookieOptions(refreshCookieMaxAge));
}

const requestContextOf = (req) => ({
  userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
  ip: req.ip,
});

/** POST /api/v1/auth/register */
export const register = asyncHandler(async (req, res) => {
  const user = await authService.registerUser(req.body);

  const accessToken = tokenService.signAccessToken(user);
  const { token: refreshToken } = await tokenService.issueRefreshToken(user.id, requestContextOf(req));
  setRefreshCookie(res, refreshToken);

  // A visitor who filled a cart before signing up keeps it.
  await mergeGuestCartIntoUser(req.cookies?.[env.auth.guestCartCookieName], user.id);

  return sendCreated(res, { user: presentUser(user), accessToken });
});

/** POST /api/v1/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await authService.verifyCredentials(email, password);

  const accessToken = tokenService.signAccessToken(user);
  const { token: refreshToken } = await tokenService.issueRefreshToken(user.id, requestContextOf(req));
  setRefreshCookie(res, refreshToken);

  await mergeGuestCartIntoUser(req.cookies?.[env.auth.guestCartCookieName], user.id);

  return sendSuccess(res, { user: presentUser(user), accessToken });
});

/**
 * POST /api/v1/auth/refresh
 *
 * Reads the refresh cookie, rotates it, and issues a fresh access token.
 */
export const refresh = asyncHandler(async (req, res) => {
  const presented = req.cookies?.[env.auth.refreshCookieName];
  if (!presented) throw new UnauthorizedError('No refresh token provided');

  const { user, refreshToken } = await tokenService.rotateRefreshToken(presented, requestContextOf(req));
  setRefreshCookie(res, refreshToken);

  return sendSuccess(res, { user: presentUser(user), accessToken: tokenService.signAccessToken(user) });
});

/** POST /api/v1/auth/logout — revokes this device's refresh token. */
export const logout = asyncHandler(async (req, res) => {
  await tokenService.revokeRefreshToken(req.cookies?.[env.auth.refreshCookieName]);
  res.clearCookie(env.auth.refreshCookieName, { path: '/' });
  return sendNoContent(res);
});

/** POST /api/v1/auth/logout-all — revokes every session for the user. */
export const logoutEverywhere = asyncHandler(async (req, res) => {
  await tokenService.revokeAllUserTokens(req.user.id);
  res.clearCookie(env.auth.refreshCookieName, { path: '/' });
  return sendNoContent(res);
});

/** GET /api/v1/auth/me */
export const me = asyncHandler(async (req, res) => {
  const user = await authService.getUserById(req.user.id);
  return sendSuccess(res, { user: presentUser(user) });
});

/** PATCH /api/v1/auth/me */
export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);
  return sendSuccess(res, { user: presentUser(user) });
});

/**
 * POST /api/v1/auth/change-password
 *
 * Every other session is revoked on success: if the password was changed
 * because it may have leaked, leaving old refresh tokens alive would defeat
 * the point.
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword(req.user.id, currentPassword, newPassword);

  await tokenService.revokeAllUserTokens(req.user.id);
  const { token } = await tokenService.issueRefreshToken(req.user.id, requestContextOf(req));
  setRefreshCookie(res, token);

  await recordAudit({
    user: req.user,
    action: 'change_password',
    entityType: 'user',
    entityId: req.user.id,
    ip: req.ip,
  });

  return sendSuccess(res, { message: 'Password updated. Other devices have been signed out.' });
});

export default { register, login, refresh, logout, logoutEverywhere, me, updateMe, changePassword };
