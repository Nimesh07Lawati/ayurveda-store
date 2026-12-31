/**
 * Display formatting.
 *
 * The currency symbol comes from CMS settings rather than being hard-coded, so
 * the store owner can switch from "Rs." to "₹" without a deploy. Call sites
 * that cannot reach settings (deep in a client component) fall back to the
 * default below.
 */

const DEFAULT_SYMBOL = 'Rs.';

/**
 * Format an amount for display.
 *
 * Uses the en-IN grouping convention (1,00,000) which matches how prices are
 * written across the subcontinent. Decimals are dropped for whole amounts
 * because "Rs. 399" reads better than "Rs. 399.00" on a product card, but kept
 * whenever there are paise to show — which matters on a cart total like
 * Rs. 1,978.57.
 */
export function formatPrice(amount: number | string | null | undefined, symbol = DEFAULT_SYMBOL): string {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value)) return `${symbol} 0`;

  const hasFraction = Math.abs(value % 1) > 0.004;
  return `${symbol} ${value.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** "31 Dec 2026" */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** "3 days ago" — for review and post timestamps where precision is noise. */
export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return '';
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31_536_000], ['month', 2_592_000], ['week', 604_800],
    ['day', 86_400], ['hour', 3_600], ['minute', 60],
  ];

  for (const [unit, size] of units) {
    const amount = Math.floor(seconds / size);
    if (amount >= 1) return `${amount} ${unit}${amount > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

/** Clamp text to a word boundary, for excerpt fallbacks. */
export function truncate(text: string, maxLength = 160): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** Strip HTML so a rich-text body can be reused as a meta description. */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
