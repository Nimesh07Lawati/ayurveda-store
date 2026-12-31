/**
 * URL slug generation with collision handling.
 *
 * Slugs are the public identity of products, categories and posts
 * (/products/triphala-powder), so they must be unique per table. Rather than
 * failing a save on a duplicate title, we append -2, -3, ... until free.
 */
import slugify from 'slugify';
import { query } from '../config/db.js';

/** Normalise arbitrary text into a slug fragment. */
export function toSlug(text) {
  return slugify(String(text ?? ''), { lower: true, strict: true, trim: true }) || 'item';
}

/**
 * Produce a slug that is unique within `table`.
 *
 * @param {string} table  Table name (trusted, from application code only).
 * @param {string} text   Source text, usually the title/name.
 * @param {string|null} [excludeId]  Row to ignore, so re-saving keeps its slug.
 * @returns {Promise<string>}
 */
export async function uniqueSlug(table, text, excludeId = null) {
  const base = toSlug(text);
  let candidate = base;
  let suffix = 1;

  // `table` is never user-controlled: callers pass a literal.
  const sql = excludeId
    ? `SELECT 1 FROM ${table} WHERE slug = $1 AND id <> $2 LIMIT 1`
    : `SELECT 1 FROM ${table} WHERE slug = $1 LIMIT 1`;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const params = excludeId ? [candidate, excludeId] : [candidate];
    const { rowCount } = await query(sql, params);
    if (rowCount === 0) return candidate;
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

export default { toSlug, uniqueSlug };
