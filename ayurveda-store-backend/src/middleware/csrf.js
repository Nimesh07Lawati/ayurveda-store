/**
 * CSRF protection for the CMS forms.
 *
 * The JSON API does not need this: it authenticates with a bearer token that
 * a cross-site form submission cannot attach. The CMS does, because it
 * authenticates with a cookie, which the browser sends automatically — so
 * without a token, any site an admin visits while logged in could POST to
 * /admin/products/:id/delete on their behalf.
 *
 * The implementation is the "signed double-submit cookie" pattern: a random
 * token is placed in a cookie *and* in a hidden form field, and the two must
 * match. An attacker's page can cause the cookie to be sent but cannot read it
 * to populate the field, because the same-origin policy forbids reading
 * another origin's cookies.
 *
 * Comparison uses `timingSafeEqual` so a token cannot be guessed byte-by-byte
 * by measuring response times.
 */
import crypto from 'node:crypto';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const CSRF_COOKIE = 'ayur_csrf';
const FIELD_NAME = '_csrf';
const TOKEN_BYTES = 32;

/** Methods that cannot change state need no token. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function constantTimeEquals(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  // timingSafeEqual throws on length mismatch, which is itself a leak-free
  // early exit: differing lengths already mean the tokens differ.
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * Issue a token (if absent) and expose it to templates as `res.locals.csrfToken`.
 * Must run before any route that renders a form.
 */
export function csrfToken(req, res, next) {
  let token = req.cookies?.[CSRF_COOKIE];

  if (!token || token.length < TOKEN_BYTES) {
    token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
    res.cookie(CSRF_COOKIE, token, {
      // Readable by the server only; the token reaches the page through the
      // rendered hidden field, never through document.cookie.
      httpOnly: true,
      secure: env.isProduction,
      sameSite: 'lax',
      path: '/',
    });
  }

  res.locals.csrfToken = token;
  res.locals.csrfField = `<input type="hidden" name="${FIELD_NAME}" value="${token}">`;
  next();
}

/** Reject state-changing requests whose token is missing or wrong. */
export function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const submitted = req.body?.[FIELD_NAME] ?? req.get('x-csrf-token');

  if (!cookieToken || !submitted || !constantTimeEquals(cookieToken, submitted)) {
    logger.warn('CSRF check failed', { path: req.originalUrl, hasCookie: Boolean(cookieToken), hasField: Boolean(submitted) });
    return res.status(403).render('pages/error', {
      title: 'Session expired',
      statusCode: 403,
      message:
        'This form could not be submitted because its security token was missing or out of date. ' +
        'Reload the page and try again.',
    });
  }

  // The field is consumed here so downstream handlers that iterate over
  // req.body do not try to persist it as a column.
  if (req.body) delete req.body[FIELD_NAME];
  next();
}

export default { csrfToken, verifyCsrf };
