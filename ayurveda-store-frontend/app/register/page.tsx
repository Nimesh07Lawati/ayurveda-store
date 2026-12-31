'use client';

/**
 * Account registration.
 *
 * Password rules are stated up front rather than only on failure — the backend
 * requires 8+ characters with a letter and a digit, and discovering that after
 * submitting is a worse experience than reading it beforehand.
 *
 * Field-level errors from the API's 422 are mapped onto their inputs.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { ApiRequestError } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { refresh } = useCart();

  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError(null);

    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || undefined,
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      await refresh();
      router.push('/account');
      router.refresh();
    } catch (caught) {
      setBusy(false);
      if (caught instanceof ApiRequestError) {
        setErrors(caught.fieldErrors);
        if (Object.keys(caught.fieldErrors).length === 0) setFormError(caught.message);
      } else {
        setFormError('Could not create your account. Please try again.');
      }
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Track orders, save favourites and check out faster"
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-amber-700 hover:underline dark:text-amber-500">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
            {formError}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" error={errors.firstName} required>
            <Input id="firstName" value={form.firstName} onChange={set('firstName')}
                   error={Boolean(errors.firstName)} required autoComplete="given-name" autoFocus />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName}>
            <Input id="lastName" value={form.lastName} onChange={set('lastName')}
                   autoComplete="family-name" />
          </Field>
        </div>

        <Field label="Email" htmlFor="email" error={errors.email} required>
          <Input id="email" type="email" value={form.email} onChange={set('email')}
                 error={Boolean(errors.email)} required autoComplete="email" />
        </Field>

        <Field label="Phone" htmlFor="phone" error={errors.phone} hint="Optional — helps with delivery">
          <Input id="phone" type="tel" value={form.phone} onChange={set('phone')}
                 error={Boolean(errors.phone)} autoComplete="tel" placeholder="+977 98XXXXXXXX" />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password}
          required
          hint="At least 8 characters, including a letter and a number"
        >
          <Input id="password" type="password" value={form.password} onChange={set('password')}
                 error={Boolean(errors.password)} required minLength={8} autoComplete="new-password" />
        </Field>

        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy && <Spinner />}
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
