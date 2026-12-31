/**
 * Hand-off of a just-placed order from checkout to the confirmation page.
 *
 * Guest checkout creates a real problem: `GET /orders/:id` requires a bearer
 * token, so a guest cannot re-fetch the order they just placed. Redirecting to
 * an order page would show them a 401 for their own purchase.
 *
 * The checkout response already contains the complete order, so it is stashed
 * in sessionStorage and read once by the confirmation page.
 *
 * sessionStorage, specifically:
 *  - it is per-tab and cleared when the tab closes, so the record does not
 *    linger on a shared computer;
 *  - it survives the client-side navigation between the two pages, which
 *    component state would not.
 *
 * If it is missing (a refresh after the tab was reopened, or a shared link),
 * the confirmation page falls back to the order-tracking form rather than
 * showing an error.
 */
import type { Order } from './types';

const KEY = 'ayur_last_order';

export function rememberLastOrder(order: Order): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Private browsing or a full quota — the confirmation page degrades to the
    // tracking form, which is a worse but working experience.
  }
}

export function readLastOrder(): Order | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Order) : null;
  } catch {
    return null;
  }
}

export function forgetLastOrder(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to do; a stale entry is harmless and tab-scoped.
  }
}
