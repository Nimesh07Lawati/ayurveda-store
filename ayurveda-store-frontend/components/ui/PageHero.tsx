/**
 * The amber page banner used at the top of inner pages.
 *
 * Lifted from the original products/about/contact pages, which each repeated
 * the same `bg-amber-700 py-20 text-white dark:bg-amber-900` block with a
 * patterned overlay.
 *
 * The overlay is an inline SVG data URI rather than `/leaf-pattern.svg` —
 * the original markup referenced that file but it was never added to
 * `public/`, so the pattern silently did nothing.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Tiling leaf motif, encoded inline so there is no extra request and no 404. */
const LEAF_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Cpath d='M30 8c0 12-9 20-20 22 0 0 8 10 20 10s20-10 20-10c-11-2-20-10-20-22z' fill='none' stroke='%23ffffff' stroke-width='1.5' opacity='0.5'/%3E%3C/svg%3E\")";

export function PageHero({
  title, subtitle, eyebrow, size = 'md', children, className,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  children?: ReactNode;
  className?: string;
}) {
  const padding = { sm: 'py-12', md: 'py-16', lg: 'py-20' }[size];

  return (
    <section
      className={cn('relative overflow-hidden bg-amber-700 text-white dark:bg-amber-900', padding, className)}
    >
      <div
        className="absolute inset-0 opacity-10"
        style={{ backgroundImage: LEAF_PATTERN }}
        aria-hidden="true"
      />
      <div className="container relative mx-auto max-w-6xl px-4 text-center">
        {eyebrow && <div className="mb-4 flex justify-center">{eyebrow}</div>}
        <h1 className="mb-4 text-4xl font-bold md:text-5xl">{title}</h1>
        {subtitle && <p className="mx-auto max-w-2xl text-lg text-amber-100">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

export { LEAF_PATTERN };
