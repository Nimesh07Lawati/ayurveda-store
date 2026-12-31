'use client';

/**
 * Cart page.
 *
 * A client component because the cart is per-visitor and lives behind an
 * httpOnly cookie — it must never be statically rendered or cached.
 *
 * Three distinct states are handled separately, because collapsing them makes
 * a loading cart look like an empty one: initialising (skeletons), empty
 * (a route back to the catalogue), and populated.
 */
import Link from 'next/link';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { CartLineItem } from '@/components/cart/CartLineItem';
import { CouponForm } from '@/components/cart/CouponForm';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { ButtonLink, Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Spinner';
import { useSettings } from '@/components/layout/SettingsProvider';

export default function CartPage() {
  const { cart, isInitialising, error, clear } = useCart();
  const currency = useSettings().currencySymbol ?? 'Rs.';

  const blocked = cart.issues.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <div className="container mx-auto max-w-6xl px-4 py-12">
        <h1 className="mb-8 text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
          Your cart
          {!isInitialising && cart.itemCount > 0 && (
            <span className="ml-3 text-lg font-normal text-stone-500 dark:text-stone-400">
              {cart.itemCount} item{cart.itemCount === 1 ? '' : 's'}
            </span>
          )}
        </h1>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}

        {isInitialising ? (
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {[1, 2].map((key) => <Skeleton key={key} className="h-32 rounded-2xl" />)}
            </div>
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        ) : cart.items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Browse our Ayurvedic formulations and add something that suits you."
            action={<ButtonLink href="/products">Shop products</ButtonLink>}
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {cart.items.map((item) => (
                <CartLineItem key={item.id} item={item} currencySymbol={currency} />
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link
                  href="/products"
                  className="text-sm font-medium text-amber-700 hover:underline dark:text-amber-500"
                >
                  ← Continue shopping
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => clear()}
                  className="text-stone-500 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                  Empty cart
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <CouponForm />

              <OrderSummary totals={cart.totals} currencySymbol={currency} couponCode={cart.coupon?.code}>
                {blocked ? (
                  <div className="space-y-3">
                    <ul className="space-y-1 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
                      {cart.issues.map((issue) => <li key={issue}>{issue}</li>)}
                    </ul>
                    <Button fullWidth disabled>Resolve the issues above</Button>
                  </div>
                ) : (
                  <ButtonLink href="/checkout" size="lg" fullWidth className="group">
                    Proceed to checkout
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </ButtonLink>
                )}
              </OrderSummary>

              <p className="px-2 text-center text-xs text-stone-500 dark:text-stone-400">
                Taxes and shipping are calculated above. Cash on delivery available across Nepal.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
