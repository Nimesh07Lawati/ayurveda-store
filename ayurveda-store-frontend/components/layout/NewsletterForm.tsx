'use client';

/**
 * Newsletter sign-up.
 *
 * The backend treats re-subscribing as success rather than a conflict, so the
 * only failure states worth showing are a malformed address and the hourly
 * rate limit. Success replaces the form with a confirmation — leaving an empty
 * input behind reads as "nothing happened".
 */
import { useState } from 'react';
import { Check, Send } from 'lucide-react';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';

export function NewsletterForm({
  source = 'footer', variant = 'light',
}: {
  source?: string;
  /** `light` sits on a pale background, `onAmber` on the amber CTA panel. */
  variant?: 'light' | 'onAmber';
}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus('sending');
    setError(null);

    try {
      await apiFetch('/newsletter/subscribe', {
        method: 'POST',
        body: { email: email.trim(), source },
        cache: 'no-store',
      });
      setStatus('done');
    } catch (caught) {
      setStatus('idle');
      setError(
        caught instanceof ApiRequestError
          ? caught.fieldErrors.email ?? caught.message
          : 'Could not subscribe. Please try again.',
      );
    }
  }

  if (status === 'done') {
    return (
      <p
        className={cn(
          'flex items-center gap-2 text-sm font-medium',
          variant === 'onAmber' ? 'text-white' : 'text-green-700 dark:text-green-400',
        )}
      >
        <Check className="h-4 w-4 shrink-0" />
        You&rsquo;re subscribed. Welcome to the AyurVeda circle.
      </p>
    );
  }

  const inputClasses = variant === 'onAmber'
    ? 'w-full rounded-full border border-white/30 bg-white/15 px-5 py-3 text-white placeholder:text-amber-100/70 focus:border-white focus:outline-none focus:ring-1 focus:ring-white'
    : 'w-full rounded-full border border-stone-200 bg-white px-5 py-3 text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100';

  const buttonClasses = variant === 'onAmber'
    ? 'shrink-0 rounded-full bg-white px-6 py-3 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-50 disabled:opacity-60'
    : 'shrink-0 rounded-full bg-amber-700 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-amber-800 disabled:opacity-60 dark:bg-amber-600 dark:hover:bg-amber-700';

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          aria-label="Email address"
          className={inputClasses}
        />
        <button type="submit" disabled={status === 'sending'} className={buttonClasses}>
          {status === 'sending' ? <Spinner /> : <Send className="h-4 w-4" />}
          <span className="ml-2">Subscribe</span>
        </button>
      </div>
      {error && (
        <p className={cn(
          'mt-2 text-sm font-medium',
          variant === 'onAmber' ? 'text-amber-100' : 'text-red-600 dark:text-red-400',
        )}>
          {error}
        </p>
      )}
    </form>
  );
}
