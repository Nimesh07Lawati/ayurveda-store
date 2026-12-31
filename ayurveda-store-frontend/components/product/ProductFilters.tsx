'use client';

/**
 * Catalogue filter controls.
 *
 * The original sidebar had checkboxes, a price slider and an "Apply Filters"
 * button, none of which were wired to anything.
 *
 * Filter state lives in the **URL**, not in component state. That is what makes
 * a filtered view shareable, bookmarkable, survivable across a refresh, and
 * correct with the browser's back button — and it lets the page stay a server
 * component that simply reads `searchParams`.
 *
 * Changing a filter resets to page 1: staying on page 4 of a narrower result
 * set usually lands on an empty page.
 */
import { useCallback, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { StarRating } from '@/components/ui/StarRating';
import { Button } from '@/components/ui/Button';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { CatalogFacets } from '@/lib/types';

export function ProductFilters({
  facets, currencySymbol,
}: {
  facets: CatalogFacets;
  currencySymbol: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeCategory = params.get('category') ?? '';
  const activeMinRating = params.get('minRating') ?? '';
  const activeMaxPrice = params.get('maxPrice') ?? '';
  const inStockOnly = params.get('inStock') === 'true';
  const onSaleOnly = params.get('onSale') === 'true';

  /** Write one or more params, always resetting pagination. */
  const update = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
      }
      next.delete('page');

      startTransition(() => {
        const query = next.toString();
        // `scroll: false` keeps the viewport on the filter the visitor just
        // changed instead of jumping to the top of the page.
        router.push(query ? `/products?${query}` : '/products', { scroll: false });
      });
    },
    [params, router],
  );

  const activeCount = [activeCategory, activeMinRating, activeMaxPrice]
    .filter(Boolean).length + (inStockOnly ? 1 : 0) + (onSaleOnly ? 1 : 0);

  const maxPrice = Math.max(facets.priceRange.maxPrice, 100);

  const panel = (
    <div className={cn('space-y-6', isPending && 'pointer-events-none opacity-60')}>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-stone-900 dark:text-stone-50">Categories</h3>
          {activeCategory && (
            <button
              type="button"
              onClick={() => update({ category: null })}
              className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-500"
            >
              Clear
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="category"
              checked={activeCategory === ''}
              onChange={() => update({ category: null })}
              className="h-4 w-4 border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
            />
            <span className="text-sm text-stone-600 dark:text-stone-400">All products</span>
          </label>
          {facets.categories.map((category) => (
            <label key={category.id} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="category"
                checked={activeCategory === category.slug}
                onChange={() => update({ category: category.slug })}
                className="h-4 w-4 border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
              />
              <span className="flex-1 text-sm text-stone-600 dark:text-stone-400">{category.name}</span>
              <span className="text-xs text-stone-400 dark:text-stone-500">{category.productCount}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-semibold text-stone-900 dark:text-stone-50">Maximum price</h3>
        <div className="space-y-3">
          <input
            type="range"
            min={0}
            max={maxPrice}
            step={50}
            defaultValue={activeMaxPrice || maxPrice}
            // `onMouseUp`/`onTouchEnd` rather than `onChange`: committing on
            // every pixel of drag would fire a request per frame.
            onMouseUp={(event) => update({ maxPrice: event.currentTarget.value })}
            onTouchEnd={(event) => update({ maxPrice: event.currentTarget.value })}
            aria-label="Maximum price"
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-amber-600 dark:bg-stone-700"
          />
          <div className="flex items-center justify-between text-sm text-stone-600 dark:text-stone-400">
            <span>{formatPrice(0, currencySymbol)}</span>
            <span className="font-medium text-stone-900 dark:text-stone-200">
              {formatPrice(activeMaxPrice || maxPrice, currencySymbol)}
            </span>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-semibold text-stone-900 dark:text-stone-50">Rating</h3>
        <div className="space-y-1.5">
          {[4, 3, 2].map((rating) => (
            <label key={rating} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="minRating"
                checked={activeMinRating === String(rating)}
                onChange={() => update({ minRating: String(rating) })}
                className="h-4 w-4 border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
              />
              <StarRating rating={rating} size="xs" showValue={false} />
              <span className="text-sm text-stone-600 dark:text-stone-400">&amp; up</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-semibold text-stone-900 dark:text-stone-50">Availability</h3>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(event) => update({ inStock: event.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
          />
          <span className="text-sm text-stone-600 dark:text-stone-400">In stock only</span>
        </label>
        <label className="mt-1.5 flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={onSaleOnly}
            onChange={(event) => update({ onSale: event.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
          />
          <span className="text-sm text-stone-600 dark:text-stone-400">On sale</span>
        </label>
      </div>

      {activeCount > 0 && (
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => {
            const search = params.get('search');
            startTransition(() => {
              router.push(search ? `/products?search=${encodeURIComponent(search)}` : '/products');
            });
          }}
        >
          <X className="h-4 w-4" />
          Clear {activeCount} filter{activeCount === 1 ? '' : 's'}
        </Button>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile: a disclosure button, since a 256px sidebar does not fit. */}
      <div className="mb-4 lg:hidden">
        <Button variant="secondary" size="sm" onClick={() => setMobileOpen((open) => !open)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filters{activeCount > 0 && ` (${activeCount})`}
        </Button>
        {mobileOpen && (
          <div className="mt-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800/50">{panel}</div>
        )}
      </div>

      <div className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-24 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800/50">{panel}</div>
      </div>
    </>
  );
}
