'use client';

/**
 * Route error boundary.
 *
 * Catches a render or data failure in any page segment. `reset()` re-renders
 * the segment, which is often enough for a transient API blip — that is why
 * the primary action is "try again" rather than a link away.
 *
 * The underlying message is shown only outside production; in production it
 * could leak internals, and it would mean nothing to a shopper anyway.
 */
import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';

export default function GlobalError({
  error, reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Storefront render error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-b from-amber-50/50 to-white px-4 py-20 dark:from-stone-950 dark:to-stone-900">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 w-fit rounded-full bg-red-100 p-5 dark:bg-red-900/30">
          <AlertTriangle className="h-10 w-10 text-red-600 dark:text-red-400" />
        </div>

        <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-50">Something went wrong</h1>
        <p className="mt-3 text-stone-600 dark:text-stone-400">
          We hit a problem loading this page. Trying again usually fixes it.
        </p>

        {process.env.NODE_ENV !== 'production' && (
          <pre className="mt-4 overflow-x-auto rounded-xl bg-stone-100 p-3 text-left text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {error.message}
          </pre>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary">Back home</ButtonLink>
        </div>
      </div>
    </div>
  );
}
