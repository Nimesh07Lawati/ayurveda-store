'use client';

/**
 * Customer sign-in.
 *
 * On success it honours a `?next=` return path so a visitor who hit the
 * wishlist heart or the account link lands back where they were — but only for
 * same-site paths, so the parameter cannot be used to bounce someone to an
 * external lookalike.
 *
 * Signing in also merges any guest cart into the account server-side, so the
 * cart badge is refreshed afterwards.
 */
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { ApiRequestError } from '@/lib/api';

/** Accept only a relative in-site path, never an absolute or protocol-relative URL. */
function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/account';
  return value;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const { refresh } = useCart();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await login(email.trim(), password);
      // The server merged the guest cart on login; pull the new state.
      await refresh();
      router.push(safeNext(params.get('next')));
      router.refresh();
    } catch (caught) {
      setBusy(false);
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : 'Could not sign you in. Please try again.',
      );
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to track orders and save favourites"
      footer={
        <>
          New here?{' '}
          <Link href="/register" className="font-medium text-amber-700 hover:underline dark:text-amber-500">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </p>
        )}

        <Field label="Email" htmlFor="email" required>
          <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)}
                 required autoComplete="email" autoFocus />
        </Field>

        <Field label="Password" htmlFor="password" required>
          <Input id="password" type="password" value={password}
                 onChange={(event) => setPassword(event.target.value)}
                 required autoComplete="current-password" />
        </Field>

        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy && <Spinner />}
          Sign in
        </Button>
      </form>

      <p className="mt-5 border-t border-stone-100 pt-5 text-center text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
        You can also{' '}
        <Link href="/track" className="font-medium text-amber-700 hover:underline dark:text-amber-500">
          track an order without an account
        </Link>
        .
      </p>
    </AuthCard>
  );
}

export default function LoginPage() {
  // useSearchParams requires a Suspense boundary during static generation.
  return (
    <Suspense fallback={<div className="min-h-[80vh]" />}>
      <LoginForm />
    </Suspense>
  );
}
