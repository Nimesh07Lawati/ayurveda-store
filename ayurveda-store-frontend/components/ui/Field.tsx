/**
 * Form primitives.
 *
 * Matches the original contact form exactly: `rounded-lg` inputs (deliberately
 * less round than the pill buttons), stone borders, amber focus ring.
 *
 * `error` renders the message *and* reddens the border, so a validation
 * failure is visible to someone who cannot distinguish the colours as well as
 * to someone who can — the text is the primary signal, colour reinforces it.
 */
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const CONTROL =
  'w-full rounded-lg border px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors ' +
  'focus:outline-none focus:ring-1 dark:text-stone-100 dark:placeholder:text-stone-500';

const NORMAL =
  'border-stone-200 bg-white focus:border-amber-500 focus:ring-amber-500 ' +
  'dark:border-stone-700 dark:bg-stone-900';

const INVALID =
  'border-red-400 bg-white focus:border-red-500 focus:ring-red-500 ' +
  'dark:border-red-500/60 dark:bg-stone-900';

export function controlClasses(hasError?: boolean) {
  return cn(CONTROL, hasError ? INVALID : NORMAL);
}

export function Field({
  label, htmlFor, error, hint, required, children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300"
      >
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
      {hint && !error && <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">{hint}</p>}
    </div>
  );
}

export function Input({ error, className, ...props }: ComponentProps<'input'> & { error?: boolean }) {
  return <input className={cn(controlClasses(error), className)} {...props} />;
}

export function Textarea({ error, className, ...props }: ComponentProps<'textarea'> & { error?: boolean }) {
  return <textarea className={cn(controlClasses(error), 'resize-y', className)} {...props} />;
}

export function Select({ error, className, children, ...props }: ComponentProps<'select'> & { error?: boolean }) {
  return (
    <select className={cn(controlClasses(error), className)} {...props}>
      {children}
    </select>
  );
}
