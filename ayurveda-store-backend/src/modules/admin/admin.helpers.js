/**
 * Shared helpers for the CMS controllers.
 *
 * `renderPage` is the single entry point every admin view goes through. It
 * injects the variables the layout always needs (sidebar counts, the current
 * path for highlighting, formatting helpers) so no controller has to remember
 * them — forgetting one would throw a template error at render time rather
 * than fail gracefully.
 */
import env from '../../config/env.js';
import { queryOne } from '../../config/db.js';

/**
 * Badge counts shown in the sidebar.
 *
 * One round-trip for all three, because this runs on every admin page load.
 */
export async function sidebarCounts() {
  const row = await queryOne(`
    SELECT (SELECT COUNT(*)::int FROM orders WHERE status = 'pending')                      AS pending_orders,
           (SELECT COUNT(*)::int FROM reviews WHERE NOT is_approved)                        AS pending_reviews,
           (SELECT COUNT(*)::int FROM contact_messages WHERE NOT is_read AND NOT is_archived) AS unread_messages
  `);

  return {
    pendingOrders: row.pending_orders,
    pendingReviews: row.pending_reviews,
    unreadMessages: row.unread_messages,
  };
}

/** Format a number as store currency: Rs. 1,798.00 */
export const formatMoney = (value) =>
  `${env.store.currencySymbol} ${Number(value ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** Short, readable timestamp: 31 Dec 2026, 13:14 */
export const formatDate = (value, withTime = true) => {
  if (!value) return '—';
  const date = new Date(value);
  const datePart = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (!withTime) return datePart;
  return `${datePart}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/** "3 days ago" — used in activity feeds where precision does not matter. */
export const timeAgo = (value) => {
  if (!value) return '—';
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  const units = [
    ['year', 31536000], ['month', 2592000], ['week', 604800],
    ['day', 86400], ['hour', 3600], ['minute', 60],
  ];
  for (const [name, size] of units) {
    const amount = Math.floor(seconds / size);
    if (amount >= 1) return `${amount} ${name}${amount > 1 ? 's' : ''} ago`;
  }
  return 'just now';
};

/** Map an order/payment status onto a badge colour class. */
export const statusBadge = (status) =>
  ({
    pending: 'badge-warning', confirmed: 'badge-info', processing: 'badge-info',
    shipped: 'badge-info', delivered: 'badge-success',
    cancelled: 'badge-danger', refunded: 'badge-danger',
    unpaid: 'badge-warning', paid: 'badge-success', failed: 'badge-danger',
    published: 'badge-success', draft: 'badge-neutral', archived: 'badge-neutral',
  })[status] ?? 'badge-neutral';

/**
 * Build a querystring that preserves current filters while changing one key.
 * Used by pagination links so paging does not drop the active filters.
 */
export const buildQuery = (current, overrides = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...overrides })) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
};

/**
 * Render an admin view with the layout's required locals already present.
 *
 * @param {import('express').Response} res
 * @param {string} view   Template path under src/admin/views
 * @param {object} locals
 */
export async function renderPage(res, view, locals = {}) {
  const counts = await sidebarCounts();

  // `status` lets a failed form validation re-render its own page with 422
  // instead of pretending the submission succeeded with a 200.
  const { status, ...rest } = locals;
  if (status) res.status(status);

  return res.render(view, {
    counts,
    currentPath: res.req.originalUrl.split('?')[0],
    storefrontUrl: env.frontendUrl,
    currency: env.store.currencySymbol,
    formatMoney,
    formatDate,
    timeAgo,
    statusBadge,
    buildQuery,
    // Defaults so a template never references an undefined local.
    errors: {},
    values: {},
    subtitle: null,
    pageActions: null,
    ...rest,
  });
}

/**
 * Checkbox inputs are absent from the body when unticked, so a plain
 * `Boolean(body.field)` would silently read "unchecked" as undefined on
 * partial updates. This normalises HTML's quirk into a real boolean.
 */
export const checkbox = (value) => value === 'on' || value === 'true' || value === '1' || value === true;

/** Turn '' into null, so an emptied optional field clears the column. */
export const nullIfBlank = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
};

/** Parse a textarea of one-item-per-line into a trimmed array. */
export const linesToArray = (value) =>
  String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Parse a comma-separated field into a trimmed, lowercased array (tags). */
export const csvToArray = (value) =>
  String(value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

export default {
  renderPage,
  sidebarCounts,
  formatMoney,
  formatDate,
  timeAgo,
  statusBadge,
  buildQuery,
  checkbox,
  nullIfBlank,
  linesToArray,
  csvToArray,
};
