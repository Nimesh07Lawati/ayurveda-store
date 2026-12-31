/**
 * CMS sign-in / sign-out.
 *
 * Uses the same `verifyCredentials` as the JSON API — one definition of what a
 * valid password is — but issues a cookie session instead of a bearer token,
 * because the consumer here is a browser following redirects, not a JS client.
 */
import env from '../../config/env.js';
import asyncHandler from '../../utils/async-handler.js';
import logger from '../../utils/logger.js';
import { recordAudit } from '../../utils/audit.js';
import * as authService from '../auth/auth.service.js';
import { signAdminSession, cookieOptions } from '../auth/token.service.js';

const SESSION_TTL_HOURS = 12;

/** Error codes the login page may be redirected back with. */
const REDIRECT_ERRORS = {
  not_staff: 'That account does not have access to the CMS.',
  session_expired: 'Your session expired. Please sign in again.',
};

/**
 * Only allow a relative path as a post-login redirect.
 *
 * Without this check, `/admin/login?next=https://evil.example` would turn the
 * login form into an open redirect that phishers could point at a lookalike.
 */
function safeNextPath(value) {
  if (typeof value !== 'string' || value === '') return '/admin';
  // Must start with a single slash: rejects absolute URLs and protocol-relative
  // "//evil.example" paths alike.
  if (!value.startsWith('/') || value.startsWith('//')) return '/admin';
  if (!value.startsWith('/admin')) return '/admin';
  return value;
}

/** GET /admin/login */
export const showLogin = (req, res) => {
  // An already-signed-in admin has no reason to see the form.
  if (res.locals.currentUser) return res.redirect('/admin');

  return res.render('pages/login', {
    csrfField: res.locals.csrfField,
    next: safeNextPath(req.query.next),
    error: REDIRECT_ERRORS[req.query.error] ?? null,
    email: '',
    // The seeded credentials are shown only in development, never in prod.
    showDemoHint: !env.isProduction,
    demoEmail: env.seedAdmin.email,
    demoPassword: env.seedAdmin.password,
  });
};

/** POST /admin/login */
export const handleLogin = asyncHandler(async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');
  const next = safeNextPath(req.body.next);

  const renderError = (message) =>
    res.status(401).render('pages/login', {
      csrfField: res.locals.csrfField,
      next,
      error: message,
      email,
      showDemoHint: !env.isProduction,
      demoEmail: env.seedAdmin.email,
      demoPassword: env.seedAdmin.password,
    });

  if (!email || !password) return renderError('Enter both your email and password.');

  let user;
  try {
    user = await authService.verifyCredentials(email, password);
  } catch (error) {
    logger.warn('CMS login failed', { email, ip: req.ip });
    return renderError(error.statusCode === 401 ? error.message : 'Could not sign you in. Please try again.');
  }

  // Customers authenticate fine but must not reach the CMS.
  if (!['staff', 'admin'].includes(user.role)) {
    logger.warn('CMS login rejected: not staff', { email, role: user.role });
    return renderError('That account does not have access to the CMS.');
  }

  res.cookie(
    env.auth.adminCookieName,
    signAdminSession(user, `${SESSION_TTL_HOURS}h`),
    cookieOptions(SESSION_TTL_HOURS * 60 * 60 * 1000),
  );

  await recordAudit({
    user,
    action: 'login',
    entityType: 'cms_session',
    entityLabel: user.email,
    ip: req.ip,
  });

  logger.info('CMS login', { userId: user.id, email: user.email });
  return res.redirect(next);
});

/** POST /admin/logout */
export const handleLogout = asyncHandler(async (req, res) => {
  if (req.user) {
    await recordAudit({
      user: req.user,
      action: 'logout',
      entityType: 'cms_session',
      entityLabel: req.user.email,
      ip: req.ip,
    });
  }
  res.clearCookie(env.auth.adminCookieName, { path: '/' });
  return res.redirect('/admin/login');
});

export default { showLogin, handleLogin, handleLogout };
