/**
 * Authentication and authorisation middleware.
 *
 * `requireAuth`   — rejects the request unless a valid bearer token is present.
 * `optionalAuth`  — attaches `req.user` when a token is present, but never
 *                   rejects. Used by endpoints that behave differently for
 *                   signed-in visitors (e.g. the cart, which also serves
 *                   guests) without forcing a login.
 * `requireRole`   — role gate, applied after requireAuth.
 * `requireAdminSession` — cookie-based gate for the server-rendered CMS.
 *
 * `req.user` is always re-read from the database rather than trusted from the
 * token body, so deactivating an account takes effect immediately instead of
 * waiting for the access token to expire.
 */
import env from '../config/env.js';
import { queryOne } from '../config/db.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { verifyAccessToken, verifyAdminSession } from '../modules/auth/token.service.js';

const USER_COLUMNS = `
  id, email, first_name, last_name, phone, role, avatar_url,
  is_active, email_verified, created_at
`;

/** Pull a bearer token out of the Authorization header. */
function bearerToken(req) {
  const header = req.get('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!token || scheme.toLowerCase() !== 'bearer') return null;
  return token.trim();
}

async function loadActiveUser(userId) {
  const user = await queryOne(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [userId]);
  if (!user) throw new UnauthorizedError('Account no longer exists');
  if (!user.is_active) throw new UnauthorizedError('Account is disabled');
  return user;
}

/** Require a valid access token. */
export async function requireAuth(req, _res, next) {
  try {
    const token = bearerToken(req);
    if (!token) throw new UnauthorizedError('Missing bearer token');

    const payload = verifyAccessToken(token);
    req.user = await loadActiveUser(payload.sub);
    next();
  } catch (error) {
    next(error);
  }
}

/** Attach `req.user` if a usable token is present; otherwise carry on. */
export async function optionalAuth(req, _res, next) {
  try {
    const token = bearerToken(req);
    if (!token) return next();

    const payload = verifyAccessToken(token);
    req.user = await loadActiveUser(payload.sub);
    next();
  } catch {
    // An expired or malformed token is treated exactly like no token at all.
    req.user = undefined;
    next();
  }
}

/**
 * Restrict a route to the given roles.
 * @param {...('customer'|'staff'|'admin')} roles
 */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError(`This action requires the ${roles.join(' or ')} role.`));
    }
    next();
  };
}

/** Shorthand for the two staff-level roles. */
export const requireStaff = requireRole('staff', 'admin');
export const requireAdmin = requireRole('admin');

/**
 * Cookie-session gate for the CMS.
 *
 * Redirects to the login page instead of returning JSON, because the consumer
 * is a browser rendering HTML, not an API client. `res.locals.currentUser` is
 * populated so every EJS template can show who is signed in.
 */
export async function requireAdminSession(req, res, next) {
  try {
    const token = req.cookies?.[env.auth.adminCookieName];
    const payload = token ? verifyAdminSession(token) : null;

    if (!payload) {
      const returnTo = encodeURIComponent(req.originalUrl);
      return res.redirect(`/admin/login?next=${returnTo}`);
    }

    const user = await loadActiveUser(payload.sub);
    if (!['staff', 'admin'].includes(user.role)) {
      res.clearCookie(env.auth.adminCookieName);
      return res.redirect('/admin/login?error=not_staff');
    }

    req.user = user;
    res.locals.currentUser = user;
    next();
  } catch {
    res.clearCookie(env.auth.adminCookieName);
    return res.redirect('/admin/login?error=session_expired');
  }
}

/** CMS routes that only a full admin may reach (user management, settings). */
export function requireAdminSessionRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).render('pages/error', {
        title: 'Not allowed',
        message: 'Your account does not have permission to open that page.',
        statusCode: 403,
      });
    }
    next();
  };
}

export default { requireAuth, optionalAuth, requireRole, requireStaff, requireAdmin, requireAdminSession };
