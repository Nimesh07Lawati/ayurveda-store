/**
 * Pill badge.
 *
 * `amber` reproduces the category chip used on the original product cards;
 * the status colours are for stock and order state, where amber would not
 * carry meaning.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'amber' | 'green' | 'red' | 'neutral' | 'solid-green' | 'solid-red';

const TONES: Record<Tone, string> = {
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  neutral: 'bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300',
  // Solid variants sit on top of product imagery, so they need full opacity.
  'solid-green': 'bg-green-500 text-white',
  'solid-red': 'bg-red-500 text-white',
};

export function Badge({
  tone = 'amber', className, children,
}: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
