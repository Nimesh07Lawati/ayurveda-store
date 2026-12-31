/**
 * Token issuing, verification and rotation.
 *
 * Two different token kinds are in play, deliberately:
 *
 *  - Access token — a short-lived (15 min) JWT sent in the
 *    `Authorization: Bearer` header. Stateless: verifying it is a signature
 *    check, no database round-trip. Because it cannot be revoked, it expires
 *    quickly.
 *
 *  - Refresh token — a 64-byte random string, never a JWT. Only its SHA-256
 *    hash is stored in `refresh_tokens`, so a database leak does not hand an
 *    attacker usable sessions. It is delivered in an httpOnly cookie, is
 *    rotated on every use, and the whole family is revoked if a used token is
 *    replayed (a strong signal of theft).
 *
 *  - Admin session — a separate JWT in an httpOnly cookie, used by the
 *    server-rendered CMS where there is no JS client to hold a bearer token.
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { query, queryOne } from '../../config/db.js';
import { UnauthorizedError } from '../../utils/errors.js';

const ACCESS_AUDIENCE = 'ayurveda-store:api';
const ADMIN_AUDIENCE = 'ayurveda-store:cms';
const ISSUER = 'ayurveda-store-backend';

/** Hash a refresh token for storage/lookup. */
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/**
 * Sign a stateless access token.
 * @param {{ id: string, email: string, role: string }} user
 */
export function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, typ: 'access' },
    env.auth.accessSecret,
    { expiresIn: env.auth.accessTokenTtl, issuer: ISSUER, audience: ACCESS_AUDIENCE },
  );
}

/** Verify an access token; throws UnauthorizedError on any problem. */
export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.auth.accessSecret, {
      issuer: ISSUER,
      audience: ACCESS_AUDIENCE,
    });
    if (payload.typ !== 'access') throw new Error('wrong token type');
    return payload;
  } catch (error) {
    throw new UnauthorizedError(
      error.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token',
    );
  }
}

/** Sign the CMS cookie session token. */
export function signAdminSession(user, ttl = '12h') {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, typ: 'admin_session' },
    env.auth.accessSecret,
    { expiresIn: ttl, issuer: ISSUER, audience: ADMIN_AUDIENCE },
  );
}

/** Verify the CMS cookie session token. Returns null instead of throwing. */
export function verifyAdminSession(token) {
  try {
    const payload = jwt.verify(token, env.auth.accessSecret, {
      issuer: ISSUER,
      audience: ADMIN_AUDIENCE,
    });
    return payload.typ === 'admin_session' ? payload : null;
  } catch {
    return null;
  }
}

/**
 * Create and persist a refresh token for a user.
 *
 * @param {string} userId
 * @param {{ userAgent?: string, ip?: string, familyId?: string }} context
 * @returns {Promise<{ token: string, expiresAt: Date, familyId: string }>}
 */
export async function issueRefreshToken(userId, context = {}) {
  const token = crypto.randomBytes(64).toString('hex');
  const familyId = context.familyId ?? crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, family_id, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, hashToken(token), familyId, context.userAgent ?? null, context.ip ?? null, expiresAt],
  );

  return { token, expiresAt, familyId };
}

/**
 * Exchange a refresh token for a new pair, rotating the old one.
 *
 * Replay detection: if the presented token exists but is already marked
 * revoked, someone is using a token that was previously rotated out. We
 * revoke the entire family so both the attacker and the victim are logged
 * out, and the real user must sign in again.
 *
 * @param {string} token
 * @returns {Promise<{ user: object, refreshToken: string, expiresAt: Date }>}
 */
export async function rotateRefreshToken(token, context = {}) {
  const tokenHash = hashToken(token);

  const stored = await queryOne(
    `SELECT rt.id, rt.user_id, rt.family_id, rt.revoked_at, rt.expires_at,
            u.id AS u_id, u.email, u.role, u.is_active, u.first_name, u.last_name
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
      WHERE rt.token_hash = $1`,
    [tokenHash],
  );

  if (!stored) throw new UnauthorizedError('Invalid refresh token');

  if (stored.revoked_at) {
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
      stored.family_id,
    ]);
    throw new UnauthorizedError('Refresh token reuse detected. Please sign in again.');
  }

  if (new Date(stored.expires_at) <= new Date()) {
    throw new UnauthorizedError('Refresh token expired');
  }

  if (!stored.is_active) throw new UnauthorizedError('Account is disabled');

  await query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [stored.id]);

  const next = await issueRefreshToken(stored.user_id, { ...context, familyId: stored.family_id });

  return {
    user: {
      id: stored.u_id,
      email: stored.email,
      role: stored.role,
      firstName: stored.first_name,
      lastName: stored.last_name,
    },
    refreshToken: next.token,
    expiresAt: next.expiresAt,
  };
}

/** Revoke a single refresh token (sign-out on this device). */
export async function revokeRefreshToken(token) {
  if (!token) return;
  await query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [
    hashToken(token),
  ]);
}

/** Revoke every refresh token for a user (sign-out everywhere). */
export async function revokeAllUserTokens(userId) {
  await query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}

/** Housekeeping: drop tokens that expired more than 7 days ago. */
export async function purgeExpiredTokens() {
  const { rowCount } = await query("DELETE FROM refresh_tokens WHERE expires_at < now() - interval '7 days'");
  return rowCount;
}

/**
 * Cookie options shared by the refresh and admin-session cookies.
 *
 * SameSite defaults to 'lax', which covers same-registrable-domain setups and
 * local development. A cross-domain storefront must set COOKIE_SAMESITE=none,
 * and browsers only accept that on a Secure cookie — so 'none' forces secure
 * on regardless of NODE_ENV, otherwise the browser would silently drop it.
 */
export function cookieOptions(maxAgeMs) {
  const sameSite = env.auth.cookieSameSite ?? (env.isProduction ? 'strict' : 'lax');

  return {
    httpOnly: true,
    secure: sameSite === 'none' ? true : env.isProduction,
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
    ...(env.auth.cookieDomain ? { domain: env.auth.cookieDomain } : {}),
  };
}

export default {
  signAccessToken,
  verifyAccessToken,
  signAdminSession,
  verifyAdminSession,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  purgeExpiredTokens,
  cookieOptions,
};
