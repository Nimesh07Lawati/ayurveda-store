'use client';

/**
 * Order tracking.
 *
 * Deliberately requires both the order number **and** the email it was placed
 * with — the backend enforces the same pair, so a guessed order number alone
 * reveals nothing about someone else's purchase.
 *
 * This is the one order view available to guests, which is why the confirmation
 * page links here as its fallback.
 */
import { useState } from 'react';
import { PackageSearch } from 'lucide-react';
import { OrderDetails } from '@/components/cart/OrderDetails';
import { PageHero } from '@/components/ui/PageHero';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { useSettings } from '@/components/layout/SettingsProvider';
import { apiFetch, ApiRequestError } from '@/lib/api';
import type { Order } from '@/lib/types';

export default function TrackOrderPage() {
  const currency = useSettings().currencySymbol ?? 'Rs.';
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOrder(null);

    try {
      const found = await apiFetch<Order>('/orders/track', {
        method: 'POST',
        body: { orderNumber: orderNumber.trim(), email: email.trim() },
        cache: 'no-store',
      });
      setOrder(found);
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError && caught.status === 404
          ? 'No order matches that number and email. Check both and try again.'
          : 'Could not look up that order. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero
        title="Track your order"
        subtitle="Enter your order number and the email you used at checkout"
        size="sm"
      />

      <div className="container mx-auto max-w-3xl px-4 py-12">
        <form
          onSubmit={handleSubmit}
          className="mb-8 space-y-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800"
        >
          <Field label="Order number" htmlFor="orderNumber" required hint="For example AYU-2026-000042">
            <Input
              id="orderNumber"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value.toUpperCase())}
              placeholder="AYU-2026-000001"
              className="font-mono"
              required
            />
          </Field>
          <Field label="Email address" htmlFor="trackEmail" required>
            <Input
              id="trackEmail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </Field>

          {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}

          <Button type="submit" disabled={busy} fullWidth>
            {busy ? <Spinner /> : <PackageSearch className="h-4 w-4" />}
            Find my order
          </Button>
        </form>

        {order && <OrderDetails order={order} currencySymbol={currency} />}
      </div>
    </div>
  );
}
