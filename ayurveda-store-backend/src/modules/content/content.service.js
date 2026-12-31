/**
 * CMS content reads.
 *
 * The storefront calls these to render copy the admin controls. Everything
 * here is read-mostly and changes rarely, so each getter is wrapped in a small
 * in-process cache: the homepage would otherwise issue the same settings query
 * on every single request.
 *
 * The cache is deliberately simple (a Map with a TTL, no Redis). It is
 * invalidated explicitly by `invalidateContentCache()` whenever the CMS writes,
 * so an admin sees their edit immediately rather than up to a TTL later. The
 * TTL only exists as a backstop for a multi-process deployment, where one
 * worker's write cannot clear another worker's memory.
 */
import { queryOne, queryMany } from '../../config/db.js';
import { NotFoundError } from '../../utils/errors.js';
import logger from '../../utils/logger.js';

const CACHE_TTL_MS = 60_000;
const cache = new Map();

function cached(key, loader) {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  // The *promise* is cached, not the resolved value, so concurrent callers
  // during a cold start share one query instead of each issuing their own.
  // A rejection must not be cached, or one transient database blip would be
  // replayed to every caller until the TTL expired.
  const value = Promise.resolve(loader()).catch((error) => {
    cache.delete(key);
    throw error;
  });

  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

/** Drop cached content. Called after every CMS write. */
export function invalidateContentCache(key) {
  if (key) cache.delete(key);
  else cache.clear();
  logger.debug('Content cache invalidated', { key: key ?? 'all' });
}

/**
 * Public site settings as a flat `{ key: value }` object.
 *
 * Private settings are excluded, so this is safe to expose unauthenticated.
 */
export function getPublicSettings() {
  return cached('settings:public', async () => {
    const rows = await queryMany('SELECT key, value FROM site_settings WHERE is_public ORDER BY key');
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  });
}

/** Every setting, grouped for the CMS settings screen. */
export async function getAllSettingsGrouped() {
  const rows = await queryMany(
    `SELECT key, value, group_name, label, help_text, input_type, is_public, sort_order, updated_at
       FROM site_settings
      ORDER BY group_name, sort_order, key`,
  );

  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.group_name)) groups.set(row.group_name, []);
    groups.get(row.group_name).push(row);
  }
  return [...groups.entries()].map(([name, settings]) => ({ name, settings }));
}

/** A single setting's value, or `fallback` when it is not defined. */
export async function getSetting(key, fallback = null) {
  const row = await queryOne('SELECT value FROM site_settings WHERE key = $1', [key]);
  return row ? row.value : fallback;
}

/**
 * Content blocks for one storefront page, as `{ blockKey: value }`.
 *
 * @param {string} page e.g. 'home', 'about', 'global'
 */
export function getPageBlocks(page) {
  return cached(`blocks:${page}`, async () => {
    const rows = await queryMany(
      'SELECT key, value, block_type FROM content_blocks WHERE page = $1 AND is_active ORDER BY sort_order',
      [page],
    );
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  });
}

/** Every block, grouped by page, for the CMS editor. */
export async function getAllBlocksGrouped() {
  const rows = await queryMany(
    `SELECT id, page, key, label, help_text, block_type, value, sort_order, is_active, updated_at
       FROM content_blocks
      ORDER BY page, sort_order, key`,
  );

  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.page)) groups.set(row.page, []);
    groups.get(row.page).push(row);
  }
  return [...groups.entries()].map(([page, blocks]) => ({ page, blocks }));
}

/** A published page by slug (About, Privacy, Shipping, ...). */
export async function getPage(slug, { includeDrafts = false } = {}) {
  const page = await queryOne(
    `SELECT id, slug, title, excerpt, body, hero_image_url, status,
            meta_title, meta_description, published_at, updated_at
       FROM pages
      WHERE slug = $1 ${includeDrafts ? '' : "AND status = 'published'"}`,
    [slug],
  );
  if (!page) throw new NotFoundError('Page');
  return page;
}

export async function listPages({ includeDrafts = false } = {}) {
  return queryMany(
    `SELECT id, slug, title, excerpt, status, is_system, published_at, updated_at
       FROM pages
      ${includeDrafts ? '' : "WHERE status = 'published'"}
      ORDER BY is_system DESC, title`,
  );
}

/** Header/footer menus keyed by location. */
export function getNavigation() {
  return cached('navigation', async () => {
    const rows = await queryMany(
      `SELECT id, location, label, url, parent_id, sort_order, opens_new_tab
         FROM navigation_items
        WHERE is_active
        ORDER BY location, sort_order`,
    );

    const byLocation = {};
    for (const row of rows) {
      (byLocation[row.location] ??= []).push(row);
    }
    return byLocation;
  });
}

export function getFaqs() {
  return cached('faqs', () =>
    queryMany(
      'SELECT id, question, answer, category, sort_order FROM faqs WHERE is_active ORDER BY category, sort_order',
    ),
  );
}

export function getTestimonials() {
  return cached('testimonials', () =>
    queryMany(
      'SELECT id, author_name, author_role, avatar_url, quote, rating FROM testimonials WHERE is_active ORDER BY sort_order',
    ),
  );
}

/**
 * Everything the storefront needs for its shared chrome, in one request.
 *
 * The Next.js layout renders the header, footer and announcement bar on every
 * page; bundling them avoids four round-trips on first paint.
 */
export async function getSiteBootstrap() {
  const [settings, navigation, globalBlocks, categories] = await Promise.all([
    getPublicSettings(),
    getNavigation(),
    getPageBlocks('global'),
    queryMany(
      `SELECT slug, name, icon FROM categories WHERE is_active ORDER BY sort_order, name LIMIT 12`,
    ),
  ]);

  return { settings, navigation, blocks: globalBlocks, categories };
}

export default {
  getPublicSettings,
  getAllSettingsGrouped,
  getSetting,
  getPageBlocks,
  getAllBlocksGrouped,
  getPage,
  listPages,
  getNavigation,
  getFaqs,
  getTestimonials,
  getSiteBootstrap,
  invalidateContentCache,
};
