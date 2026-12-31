/**
 * Shared shell for the login and register pages.
 *
 * Centres a single card on the amber gradient, matching the CMS login screen so
 * the two sign-in experiences feel like one product.
 */
import Link from 'next/link';
import { Leaf } from 'lucide-react';
import type { ReactNode } from 'react';

export function AuthCard({
  title, subtitle, children, footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-gradient-to-b from-amber-50/50 to-white px-4 py-16 dark:from-stone-950 dark:to-stone-900">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <Leaf className="h-7 w-7 text-amber-700 dark:text-amber-500" />
          </Link>
          <h1 className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-50">{title}</h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{subtitle}</p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-stone-800">{children}</div>

        <p className="mt-6 text-center text-sm text-stone-600 dark:text-stone-400">{footer}</p>
      </div>
    </div>
  );
}
