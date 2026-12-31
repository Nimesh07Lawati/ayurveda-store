'use client';

/**
 * Order confirmation.
 *
 * Reads the order handed over by checkout (see `lib/last-order`). When that is
 * absent — a reopened tab, a shared link — it offers the tracking form instead
 * of an error, because the order itself is fine; only this tab's memory of it
 * is gone.
 */
import { useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail, Receipt } from 'lucide-react';
import { OrderDetails } from '@/components/cart/OrderDetails';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Spinner';
import { useSettings } from '@/components/layout/SettingsProvider';
import { readLastOrder } from '@/lib/last-order';
import type { Order } from '@/lib/types';

export default function OrderConfirmationPage() {
  const settings = useSettings();
  const currency = settings.currencySymbol ?? 'Rs.';
  /**
   * sessionStorage is a client-only store, so it is read with
   * `useSyncExternalStore` rather than an effect.
   *
   * The server snapshot is deliberately `null`: during SSR and hydration there
   * is no order, so the skeleton renders on both sides and there is no
   * hydration mismatch. The client snapshot resolves immediately after, with no
   * extra render pass and no setState-in-effect.
   *
   * `subscribe` is a no-op because the value is written once by checkout before
   * this page mounts and never changes while it is open.
   */
  const order = useSyncExternalStore<Order | null>(
    useCallback(() => () => {}, []),
    useCallback(() => readLastOrder(), []),
    useCallback(() => null, []),
  );
  const checked = typeof window !== 'undefined';

  if (!checked) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
        <div className="container mx-auto max-w-2xl px-4 py-16">
          <EmptyState
            icon={Receipt}
            title="No recent order in this tab"
            description="Your order was placed successfully — this page just cannot recall which one. Look it up with your order number and email."
            action={<ButtonLink href="/track">Track an order</ButtonLink>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
            <CheckCircle2 className="h-9 w-9 text-green-600 dark:text-green-400" />
          </div>
          <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
            Thank you for your order
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-stone-600 dark:text-stone-400">
            We have received your order and will confirm it shortly. Keep your order number
            handy — you can use it to check progress at any time.
          </p>
        </div>

        <OrderDetails order={order} currencySymbol={currency} />

        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/50 dark:bg-amber-900/20">
          <p className="flex items-start gap-2 text-sm text-amber-900 dark:text-amber-300">
            <Mail className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Email confirmations are not yet automated, so please note your order number{' '}
              <strong className="font-mono">{order.orderNumber}</strong>. Questions?{' '}
              <Link href="/contact" className="font-medium underline">Get in touch</Link>.
            </span>
          </p>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/products">Continue shopping</ButtonLink>
          <ButtonLink href="/track" variant="secondary">Track this order</ButtonLink>
        </div>
      </div>
    </div>
  );
}
