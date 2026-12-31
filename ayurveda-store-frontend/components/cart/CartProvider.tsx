'use client';

/**
 * Cart state.
 *
 * The cart lives in the backend, keyed by an httpOnly cookie, so it cannot be
 * read during server rendering without forwarding cookies — and it must never
 * be statically cached, since it is per-visitor. It is therefore fetched on the
 * client after mount.
 *
 * Every mutation returns the *complete* recalculated cart from the API, so the
 * provider replaces its state wholesale rather than patching it locally. That
 * is deliberate: the server owns pricing (discount, tax, free-shipping
 * threshold), and recomputing any of it here would risk showing a total that
 * differs from the one charged.
 *
 * Mutations are serialised through a promise chain. Clicking "add" three times
 * quickly would otherwise fire three overlapping requests whose responses could
 * arrive out of order, leaving the badge showing a stale count.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { apiFetch, ApiRequestError } from '@/lib/api';
import type { Cart } from '@/lib/types';

/** Shape used before the first fetch resolves, so consumers never see null. */
const EMPTY_CART: Cart = {
  id: null,
  items: [],
  itemCount: 0,
  totals: {
    subtotal: 0, discountAmount: 0, taxAmount: 0, shippingAmount: 0,
    totalAmount: 0, currency: 'NPR', taxPercent: 0,
    freeShippingApplied: false, freeShippingThreshold: 0, amountToFreeShipping: 0,
  },
  coupon: null,
  issues: [],
  canCheckout: false,
};

interface CartContextValue {
  cart: Cart;
  /** True until the first fetch settles — lets the badge stay blank, not "0". */
  isInitialising: boolean;
  /** True while any mutation is in flight. */
  isMutating: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addItem: (productId: string, quantity?: number) => Promise<void>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  clearError: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [isInitialising, setIsInitialising] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Tail of the mutation chain, so requests cannot interleave. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  /**
   * Run `operation` after any in-flight mutation, then store its result.
   *
   * Errors are surfaced on `error` *and* rethrown, so a caller that wants to
   * react (keep a drawer open, restore an input) can, while callers that do
   * not still get the message rendered somewhere.
   */
  const enqueue = useCallback(async (operation: () => Promise<Cart>) => {
    const run = queue.current.then(async () => {
      if (mounted.current) {
        setIsMutating(true);
        setError(null);
      }
      try {
        const next = await operation();
        if (mounted.current) setCart(next);
        return next;
      } catch (caught) {
        const message = caught instanceof ApiRequestError
          ? caught.message
          : 'Something went wrong. Please try again.';
        if (mounted.current) setError(message);
        throw caught;
      } finally {
        if (mounted.current) setIsMutating(false);
      }
    });

    // Keep the chain alive even when this link rejects, or every later
    // mutation would be dropped by the unhandled rejection.
    queue.current = run.catch(() => undefined);
    await run;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await apiFetch<Cart>('/cart', { cache: 'no-store' });
      if (mounted.current) setCart(next);
    } catch {
      // A failed read leaves the previous cart in place; the header simply
      // shows no badge rather than an error the visitor cannot act on.
    } finally {
      if (mounted.current) setIsInitialising(false);
    }
  }, []);

  /**
   * Load the cart once on mount.
   *
   * eslint-disable justification: `react-hooks/set-state-in-effect` fires
   * because `refresh` eventually calls setState. It cannot see that every
   * setState inside it happens *after* an await — the effect body itself
   * schedules a fetch and returns, triggering no synchronous render cascade.
   *
   * Fetching external data on mount is the sanctioned use of an effect, and the
   * race the rule guards against is handled explicitly by the `mounted` ref,
   * which stops a late response writing to an unmounted provider.
   */
  // eslint-disable-next-line react-hooks/set-state-in-effect -- setState occurs post-await; see above
  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo<CartContextValue>(() => ({
    cart,
    isInitialising,
    isMutating,
    error,
    refresh,
    clearError: () => setError(null),

    addItem: (productId, quantity = 1) =>
      enqueue(() => apiFetch<Cart>('/cart/items', {
        method: 'POST',
        body: { productId, quantity },
        cache: 'no-store',
      })),

    updateItem: (itemId, quantity) =>
      enqueue(() => apiFetch<Cart>(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: { quantity },
        cache: 'no-store',
      })),

    removeItem: (itemId) =>
      enqueue(() => apiFetch<Cart>(`/cart/items/${itemId}`, {
        method: 'DELETE',
        cache: 'no-store',
      })),

    clear: () =>
      enqueue(() => apiFetch<Cart>('/cart', { method: 'DELETE', cache: 'no-store' })),

    applyCoupon: (code) =>
      enqueue(() => apiFetch<Cart>('/cart/coupon', {
        method: 'POST',
        body: { code },
        cache: 'no-store',
      })),

    removeCoupon: () =>
      enqueue(() => apiFetch<Cart>('/cart/coupon', { method: 'DELETE', cache: 'no-store' })),
  }), [cart, isInitialising, isMutating, error, refresh, enqueue]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/** Access the cart. Throws if used outside the provider, which is a wiring bug. */
export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
