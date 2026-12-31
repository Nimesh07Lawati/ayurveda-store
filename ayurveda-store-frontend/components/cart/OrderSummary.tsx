'use client';

/**
 * Totals panel, shared by the cart and checkout pages.
 *
 * Every figure is rendered straight from the server's `totals` object — nothing
 * is recomputed here. The backend owns the order of operations (discount, then
 * tax on the discounted base, then the free-shipping test), and duplicating
 * that arithmetic in the UI is exactly how a cart total starts disagreeing with
 * the amount charged.
 *
 * The free-shipping nudge is shown only when it is achievable and informative:
 * how much more to spend, not a generic banner.
 */
import { Truck } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import type { CartTotals } from '@/lib/types';

export function OrderSummary({
  totals, currencySymbol, couponCode, children,
}: {
  totals: CartTotals;
  currencySymbol: string;
  couponCode?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
      <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">Order summary</h2>

      <dl className="space-y-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-stone-600 dark:text-stone-400">Subtotal</dt>
          <dd className="font-medium text-stone-900 dark:text-stone-100">
            {formatPrice(totals.subtotal, currencySymbol)}
          </dd>
        </div>

        {totals.discountAmount > 0 && (
          <div className="flex justify-between text-green-700 dark:text-green-400">
            <dt>Discount{couponCode ? ` (${couponCode})` : ''}</dt>
            <dd className="font-medium">− {formatPrice(totals.discountAmount, currencySymbol)}</dd>
          </div>
        )}

        <div className="flex justify-between">
          <dt className="text-stone-600 dark:text-stone-400">
            Tax{totals.taxPercent > 0 ? ` (${totals.taxPercent}%)` : ''}
          </dt>
          <dd className="font-medium text-stone-900 dark:text-stone-100">
            {formatPrice(totals.taxAmount, currencySymbol)}
          </dd>
        </div>

        <div className="flex justify-between">
          <dt className="text-stone-600 dark:text-stone-400">Shipping</dt>
          <dd className="font-medium text-stone-900 dark:text-stone-100">
            {totals.freeShippingApplied || totals.shippingAmount === 0 ? (
              <span className="text-green-700 dark:text-green-400">Free</span>
            ) : (
              formatPrice(totals.shippingAmount, currencySymbol)
            )}
          </dd>
        </div>

        <div className="flex justify-between border-t border-stone-200 pt-3 dark:border-stone-700">
          <dt className="font-semibold text-stone-900 dark:text-stone-50">Total</dt>
          <dd className="text-xl font-bold text-amber-700 dark:text-amber-500">
            {formatPrice(totals.totalAmount, currencySymbol)}
          </dd>
        </div>
      </dl>

      {/* Only shown when spending a little more would actually earn free shipping. */}
      {!totals.freeShippingApplied && totals.amountToFreeShipping > 0 && totals.subtotal > 0 && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          <Truck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Add {formatPrice(totals.amountToFreeShipping, currencySymbol)} more to qualify for free shipping.
          </span>
        </div>
      )}

      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
