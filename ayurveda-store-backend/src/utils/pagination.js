/**
 * Offset pagination helpers.
 *
 * Page/limit are clamped so a client cannot ask for `limit=1000000` and make
 * the database read the whole table.
 */
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 100;

/**
 * @param {Record<string, unknown>} query  Express `req.query`
 * @param {number} [defaultLimit]
 * @returns {{ page: number, limit: number, offset: number }}
 */
export function parsePagination(query, defaultLimit = DEFAULT_LIMIT) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const requested = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(MAX_LIMIT, Math.max(1, requested));
  return { page, limit, offset: (page - 1) * limit };
}

/**
 * Build the `meta.pagination` block that accompanies every list response.
 *
 * @param {{ page: number, limit: number }} params
 * @param {number} total Total row count matching the filter.
 */
export function buildPaginationMeta({ page, limit }, total) {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

/**
 * Translate a client-supplied sort key into a safe `ORDER BY` fragment.
 *
 * The returned string is interpolated into SQL, so it MUST come from the
 * allow-list — never from raw input. Anything unrecognised falls back to the
 * default, which is why this helper exists instead of inlining the lookup.
 *
 * @param {string|undefined} requested
 * @param {Record<string, string>} allowed  sortKey -> SQL fragment
 * @param {string} fallbackKey
 */
export function resolveSort(requested, allowed, fallbackKey) {
  const key = typeof requested === 'string' ? requested : '';
  return allowed[key] ?? allowed[fallbackKey];
}

export default { parsePagination, buildPaginationMeta, resolveSort };
