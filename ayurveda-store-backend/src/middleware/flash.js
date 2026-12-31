/**
 * One-shot flash messages for the CMS.
 *
 * After a successful POST the admin is redirected (POST-redirect-GET, so a
 * refresh cannot re-submit the form). The confirmation has to survive that
 * redirect, which a normal local variable cannot — so it is stashed in a
 * short-lived cookie and cleared as soon as it has been read once.
 *
 * A cookie rather than a server-side session keeps the backend stateless and
 * horizontally scalable: there is no session store to share between workers.
 */
const FLASH_COOKIE = 'ayur_flash';
const MAX_AGE_MS = 60_000;

/** Read any pending flash into `res.locals.flash`, then clear it. */
export function flashMiddleware(req, res, next) {
  const raw = req.cookies?.[FLASH_COOKIE];

  res.locals.flash = null;
  if (raw) {
    try {
      res.locals.flash = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    } catch {
      // A corrupted cookie is not worth an error page; drop it silently.
    }
    res.clearCookie(FLASH_COOKIE, { path: '/' });
  }

  /**
   * Queue a message for the next request.
   * @param {'success'|'error'|'info'|'warning'} type
   * @param {string} message
   */
  res.flash = (type, message) => {
    const payload = Buffer.from(JSON.stringify({ type, message }), 'utf8').toString('base64url');
    res.cookie(FLASH_COOKIE, payload, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: MAX_AGE_MS });
  };

  /** Flash a success message and redirect — the usual tail of a CMS POST. */
  res.flashRedirect = (type, message, location) => {
    res.flash(type, message);
    res.redirect(location);
  };

  next();
}

export default flashMiddleware;
