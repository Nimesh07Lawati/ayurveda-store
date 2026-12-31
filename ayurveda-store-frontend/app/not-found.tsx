/**
 * 404 page.
 *
 * Reached by `notFound()` from a product, post or CMS page route, and by any
 * unmatched URL. Offers the three routes out that cover almost every case,
 * rather than a dead end.
 */
import { Compass, Leaf } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-b from-amber-50/50 to-white px-4 py-20 dark:from-stone-950 dark:to-stone-900">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 w-fit rounded-full bg-amber-100 p-5 dark:bg-amber-900/30">
          <Compass className="h-10 w-10 text-amber-700 dark:text-amber-400" />
        </div>

        <p className="text-sm font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-500">
          404
        </p>
        <h1 className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-50">
          We couldn&rsquo;t find that page
        </h1>
        <p className="mt-3 text-stone-600 dark:text-stone-400">
          The link may be out of date, or the product may no longer be stocked.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/products">Browse products</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            <Leaf className="h-4 w-4" />
            Back home
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
