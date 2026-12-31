/**
 * Storefront cache invalidation.
 *
 * The Next.js storefront caches API reads, so a CMS save is not visible until
 * those caches expire. This pings the storefront's /api/revalidate webhook so
 * the affected tags are dropped at once and the admin sees their change on the
 * next reload.
 *
 * Deliberately fire-and-forget: a storefront that is down, slow or not yet
 * deployed must never fail or delay a save the admin already completed. The
 * `revalidate` windows on the frontend remain the backstop.
 */
import env from '../config/env.js';
import logger from './logger.js';

/** Abort rather than hold a CMS response open on an unresponsive storefront. */
const TIMEOUT_MS = 3000;

/**
 * @param {Array<'content'|'catalogue'|'blog'>} tags Caches to purge.
 */
export function revalidateStorefront(tags) {
  if (!env.storefront.revalidateUrl || !env.storefront.revalidateSecret) {
    // Not configured — normal in local development without the frontend running.
    logger.debug('Storefront revalidation skipped (not configured)', { tags });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  // Intentionally not awaited by callers; errors are swallowed and logged.
  void fetch(env.storefront.revalidateUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': env.storefront.revalidateSecret,
    },
    body: JSON.stringify({ tags }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        logger.warn('Storefront revalidation rejected', { status: response.status, tags });
        return;
      }
      logger.debug('Storefront revalidated', { tags });
    })
    .catch((error) => {
      logger.warn('Storefront revalidation failed', {
        message: error.name === 'AbortError' ? `timed out after ${TIMEOUT_MS}ms` : error.message,
        tags,
      });
    })
    .finally(() => clearTimeout(timer));
}

export default revalidateStorefront;
