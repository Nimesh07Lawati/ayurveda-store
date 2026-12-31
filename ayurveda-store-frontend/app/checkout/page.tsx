'use client';

/**
 * Checkout.
 *
 * Collects contact details and a shipping address — and nothing else. No
 * prices, totals or line items are submitted: the server recomputes all of it
 * from the cart inside the checkout transaction, so a tampered request cannot
 * change what is charged.
 *
 * Two guards before the form is usable:
 *   - an empty cart redirects back to /cart, because a checkout form with
 *     nothing to buy is a dead end;
 *   - the submit button stays disabled while the cart reports stock issues,
 *     mirroring the server's own refusal.
 *
 * Field errors come back from the API's 422 details and are mapped onto the
 * matching inputs, so "phone must be valid" appears under the phone field.
 */
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { AlertCircle, Banknote, CreditCard, Lock, Package, Smartphone } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useAuth } from '@/components/auth/AuthProvider';
import { useSettings } from '@/components/layout/SettingsProvider';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Spinner, Skeleton } from '@/components/ui/Spinner';
import { apiFetch, ApiRequestError, resolveImageUrl } from '@/lib/api';
import { rememberLastOrder } from '@/lib/last-order';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { CheckoutInput, Order } from '@/lib/types';

const PAYMENT_METHODS = [
  { value: 'cod', label: 'Cash on delivery', hint: 'Pay when your parcel arrives', Icon: Banknote },
  { value: 'esewa', label: 'eSewa', hint: 'Confirmed manually after payment', Icon: Smartphone },
  { value: 'khalti', label: 'Khalti', hint: 'Confirmed manually after payment', Icon: Smartphone },
  { value: 'bank_transfer', label: 'Bank transfer', hint: 'We will send account details', Icon: CreditCard },
] as const;

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, isInitialising, refresh } = useCart();
  const { user } = useAuth();
  const settings = useSettings();
  const currency = settings.currencySymbol ?? 'Rs.';

  const [form, setForm] = useState<CheckoutInput>({
    fullName: '', email: '', phone: '',
    line1: '', line2: '', city: '', state: '', postalCode: '',
    country: 'Nepal', paymentMethod: 'cod', note: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /**
   * Prefill from the signed-in account, so a returning customer retypes less.
   *
   * The session resolves after mount, so this cannot be an initial state value.
   * Adjusting during render (guarded by `prefilledFor`) fills the fields before
   * the first paint and runs exactly once per user — an effect would flash
   * empty inputs first, and re-running it would overwrite anything typed in the
   * meantime.
   */
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  if (user && prefilledFor !== user.id) {
    setPrefilledFor(user.id);
    setForm((current) => ({
      ...current,
      fullName: current.fullName || `${user.firstName} ${user.lastName}`.trim(),
      email: current.email || user.email,
      phone: current.phone || user.phone || '',
    }));
  }

  // An empty cart has nothing to check out; send them back rather than
  // rendering a form that can only fail.
  useEffect(() => {
    if (!isInitialising && cart.items.length === 0 && !submitting) {
      router.replace('/cart');
    }
  }, [isInitialising, cart.items.length, submitting, router]);

  const set = (key: keyof CheckoutInput) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      const { order } = await apiFetch<{ order: Order }>('/orders/checkout', {
        method: 'POST',
        body: {
          ...form,
          line2: form.line2?.trim() || undefined,
          state: form.state?.trim() || undefined,
          postalCode: form.postalCode?.trim() || undefined,
          note: form.note?.trim() || undefined,
        },
        cache: 'no-store',
      });

      // A guest cannot re-fetch their own order (GET /orders/:id needs a
      // token), so hand the full order to the confirmation page directly.
      rememberLastOrder(order);

      // The server emptied the cart; sync the badge before navigating away.
      await refresh();
      router.push('/orders/confirmation');
    } catch (caught) {
      setSubmitting(false);
      if (caught instanceof ApiRequestError) {
        const fields = caught.fieldErrors;
        setErrors(fields);
        // A stock or coupon failure has no field to attach to.
        if (Object.keys(fields).length === 0) setFormError(caught.message);
        if (caught.status === 400) await refresh();
      } else {
        setFormError('Could not place your order. Please try again.');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  if (isInitialising) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-12">
        <Skeleton className="mb-8 h-10 w-64" />
        <div className="grid gap-8 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  const blocked = cart.issues.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <div className="container mx-auto max-w-6xl px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">Checkout</h1>
        <p className="mb-8 flex items-center gap-1.5 text-sm text-stone-500 dark:text-stone-400">
          <Lock className="h-3.5 w-3.5" />
          Your details are used only to fulfil this order.
        </p>

        {formError && (
          <div className="mb-6 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-900/20">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                Your order could not be placed
              </p>
              <p className="mt-0.5 text-sm text-red-600 dark:text-red-400">{formError}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
              <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">
                Contact details
              </h2>
              <div className="space-y-4">
                <Field label="Full name" htmlFor="fullName" error={errors.fullName} required>
                  <Input id="fullName" value={form.fullName} onChange={set('fullName')}
                         error={Boolean(errors.fullName)} required autoComplete="name" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Email" htmlFor="email" error={errors.email} required>
                    <Input id="email" type="email" value={form.email} onChange={set('email')}
                           error={Boolean(errors.email)} required autoComplete="email" />
                  </Field>
                  <Field label="Phone" htmlFor="phone" error={errors.phone} required
                         hint="So the courier can reach you">
                    <Input id="phone" type="tel" value={form.phone} onChange={set('phone')}
                           error={Boolean(errors.phone)} required autoComplete="tel"
                           placeholder="+977 98XXXXXXXX" />
                  </Field>
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
              <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">
                Delivery address
              </h2>
              <div className="space-y-4">
                <Field label="Address line 1" htmlFor="line1" error={errors.line1} required>
                  <Input id="line1" value={form.line1} onChange={set('line1')}
                         error={Boolean(errors.line1)} required autoComplete="address-line1"
                         placeholder="Street, house number" />
                </Field>
                <Field label="Address line 2" htmlFor="line2" error={errors.line2}
                       hint="Landmark, apartment — optional">
                  <Input id="line2" value={form.line2} onChange={set('line2')}
                         autoComplete="address-line2" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="City" htmlFor="city" error={errors.city} required>
                    <Input id="city" value={form.city} onChange={set('city')}
                           error={Boolean(errors.city)} required autoComplete="address-level2" />
                  </Field>
                  <Field label="Province / State" htmlFor="state" error={errors.state}>
                    <Input id="state" value={form.state} onChange={set('state')}
                           autoComplete="address-level1" />
                  </Field>
                  <Field label="Postal code" htmlFor="postalCode" error={errors.postalCode}>
                    <Input id="postalCode" value={form.postalCode} onChange={set('postalCode')}
                           autoComplete="postal-code" />
                  </Field>
                </div>
                <Field label="Country" htmlFor="country" error={errors.country} required>
                  <Input id="country" value={form.country} onChange={set('country')}
                         error={Boolean(errors.country)} required autoComplete="country-name" />
                </Field>
              </div>
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
              <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">Payment</h2>
              <div className="space-y-2">
                {PAYMENT_METHODS.map(({ value, label, hint, Icon }) => (
                  <label
                    key={value}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors',
                      form.paymentMethod === value
                        ? 'border-amber-500 bg-amber-50 dark:border-amber-600 dark:bg-amber-900/20'
                        : 'border-stone-200 hover:border-stone-300 dark:border-stone-700 dark:hover:border-stone-600',
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={value}
                      checked={form.paymentMethod === value}
                      onChange={() => setForm((current) => ({ ...current, paymentMethod: value }))}
                      className="h-4 w-4 border-stone-300 text-amber-600 focus:ring-amber-500"
                    />
                    <Icon className="h-5 w-5 text-amber-700 dark:text-amber-500" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-50">{label}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">{hint}</p>
                    </div>
                  </label>
                ))}
              </div>
              {form.paymentMethod !== 'cod' && (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                  Online payment is not yet automated. Place the order and we will contact you with
                  payment details — your order is held until payment is confirmed.
                </p>
              )}
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
              <Field label="Order note" htmlFor="note" error={errors.note}
                     hint="Delivery instructions or anything we should know — optional">
                <Textarea id="note" rows={3} value={form.note} onChange={set('note')} maxLength={1000} />
              </Field>
            </section>
          </div>

          {/* ── Summary rail ──────────────────────────────────────────── */}
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
              <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">
                {cart.itemCount} item{cart.itemCount === 1 ? '' : 's'}
              </h2>
              <ul className="space-y-3">
                {cart.items.map((item) => {
                  const image = resolveImageUrl(item.imageUrl);
                  return (
                    <li key={item.id} className="flex items-center gap-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-stone-100 dark:bg-stone-700">
                        {image ? (
                          <Image src={image} alt="" fill sizes="48px" className="object-cover" />
                        ) : (
                          <Package className="absolute inset-0 m-auto h-5 w-5 text-stone-400" />
                        )}
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-700 px-1 text-[10px] font-bold text-white">
                          {item.quantity}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                          {item.name}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {formatPrice(item.lineTotal, currency)}
                      </p>
                    </li>
                  );
                })}
              </ul>
              <Link
                href="/cart"
                className="mt-4 inline-block text-sm font-medium text-amber-700 hover:underline dark:text-amber-500"
              >
                Edit cart
              </Link>
            </div>

            <OrderSummary totals={cart.totals} currencySymbol={currency} couponCode={cart.coupon?.code}>
              {blocked ? (
                <>
                  <ul className="mb-3 space-y-1 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
                    {cart.issues.map((issue) => <li key={issue}>{issue}</li>)}
                  </ul>
                  <Button type="button" fullWidth disabled>Resolve issues in your cart</Button>
                </>
              ) : (
                <Button type="submit" size="lg" fullWidth disabled={submitting}>
                  {submitting && <Spinner />}
                  {submitting ? 'Placing order…' : `Place order · ${formatPrice(cart.totals.totalAmount, currency)}`}
                </Button>
              )}
            </OrderSummary>

            <p className="px-2 text-center text-xs text-stone-500 dark:text-stone-400">
              By placing this order you agree to our{' '}
              <Link href="/privacy" className="underline hover:text-amber-700">privacy policy</Link> and{' '}
              <Link href="/returns" className="underline hover:text-amber-700">returns policy</Link>.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
