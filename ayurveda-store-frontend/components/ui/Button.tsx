/**
 * Button and ButtonLink.
 *
 * The visual language here is lifted directly from the original hand-written
 * pages — pill shape, amber-700 fill, amber-800 on hover, with the dark-mode
 * pairing shifted one step lighter (amber-600/700) so it does not glow against
 * a stone-950 background.
 *
 * Codifying it as a component means a new page cannot drift: before this, the
 * same twelve utility classes were pasted into every call site, and any one of
 * them could lose a `dark:` variant without anyone noticing.
 */
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700',
  secondary:
    'border border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800',
  ghost:
    'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
  danger:
    'bg-red-600 text-white hover:bg-red-700',
  // For use on an amber hero, where an amber button would disappear.
  inverse:
    'bg-white text-amber-700 hover:bg-amber-50',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-4 text-xs',
  md: 'h-11 px-6 text-sm',
  lg: 'h-12 px-8 text-sm',
};

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-stone-950 disabled:cursor-not-allowed disabled:opacity-60';

interface StyleProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export function buttonClasses({ variant = 'primary', size = 'md', fullWidth }: StyleProps = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full');
}

export function Button({
  variant, size, fullWidth, className, children, ...props
}: ComponentProps<'button'> & StyleProps) {
  return (
    <button className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...props}>
      {children}
    </button>
  );
}

export function ButtonLink({
  variant, size, fullWidth, className, children, ...props
}: ComponentProps<typeof Link> & StyleProps & { children: ReactNode }) {
  return (
    <Link className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...props}>
      {children}
    </Link>
  );
}
