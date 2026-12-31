'use client';

/**
 * Coupon entry.
 *
 * The backend returns a *specific* reason when a code is rejected ("Spend at
 * least Rs. 500 to use this coupon", "That coupon has expired"), so the message
 * is surfaced verbatim — a generic "invalid code" would hide the fact that the
 * code is fine and the basket is simply too small.
 */
import { useState } from 'react';
import { Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useCart } from '@/components/cart/CartProvider';

export function CouponForm() {
  const { cart, applyCoupon, removeCoupon } = useCart();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleApply(event: React.FormEvent) {
    event.preventDefault();
    if (!code.trim()) return;

    setBusy(true);
    setError(null);
    try {
      await applyCoupon(code.trim());
      setCode('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not apply that code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);
    try {
      await removeCoupon();
    } finally {
      setBusy(false);
    }
  }

  if (cart.coupon) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-green-600 dark:text-green-400" />
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                {cart.coupon.code} applied
              </p>
              {cart.coupon.description && (
                <p className="text-xs text-stone-500 dark:text-stone-400">{cart.coupon.description}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            disabled={busy}
            aria-label="Remove coupon"
            className="rounded-full p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-700"
          >
            {busy ? <Spinner /> : <X className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-800">
      <form onSubmit={handleApply}>
        <label htmlFor="coupon" className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
          Have a coupon?
        </label>
        <div className="flex gap-2">
          <input
            id="coupon"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="WELCOME10"
            maxLength={40}
            className="w-full rounded-lg border border-stone-200 px-4 py-2.5 font-mono text-sm uppercase text-stone-900 placeholder:font-sans placeholder:normal-case placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
          <Button type="submit" variant="secondary" size="md" disabled={busy || !code.trim()}>
            {busy ? <Spinner /> : 'Apply'}
          </Button>
        </div>
      </form>

      {/* `couponError` is set when a previously-applied code went invalid while
          the cart sat open — a different situation from a bad entry. */}
      {(error || cart.couponError) && (
        <p className="mt-2 text-sm font-medium text-red-600 dark:text-red-400">
          {error ?? cart.couponError}
        </p>
      )}
    </div>
  );
}
