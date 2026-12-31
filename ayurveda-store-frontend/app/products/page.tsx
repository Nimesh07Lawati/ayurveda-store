/**
 * Product listing.
 *
 * A server component that reads every filter from `searchParams` and asks the
 * API for exactly that page of results. All the state the original page faked
 * with static markup — the result count, the active sort, the page numbers —
 * is now real.
 *
 * The interactive parts (filters, search, sort) are small client components
 * that only write to the URL; this component stays on the server, so the grid
 * is server-rendered and indexable.
 */
import type { Metadata } from 'next';
import { Package, SearchX } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductFilters } from '@/components/product/ProductFilters';
import { CatalogToolbar } from '@/components/product/CatalogToolbar';
import { PageHero } from '@/components/ui/PageHero';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import { getCatalogFacets, getProducts, getSiteBootstrap } from '@/lib/queries';

export const metadata: Metadata = {
  title: 'Products',
  description: 'Browse pure, lab-tested Ayurvedic herbs, oils and supplements.',
};

/** Next 15+ passes searchParams as a promise. */
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Take the first value when a param is repeated (`?category=a&category=b`). */
const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const query = {
    page: Number(one(params.page)) || 1,
    limit: 12,
    search: one(params.search),
    category: one(params.category),
    sort: one(params.sort),
    minRating: one(params.minRating) ? Number(one(params.minRating)) : undefined,
    maxPrice: one(params.maxPrice) ? Number(one(params.maxPrice)) : undefined,
    inStock: one(params.inStock) === 'true' ? true : undefined,
    onSale: one(params.onSale) === 'true' ? true : undefined,
  };

  const [{ products, pagination }, facets, { settings }] = await Promise.all([
    getProducts(query),
    getCatalogFacets(),
    getSiteBootstrap(),
  ]);

  const currency = settings.currencySymbol ?? 'Rs.';
  const activeCategory = facets.categories.find((category) => category.slug === query.category);

  // Carried into the pagination links so paging keeps the active filters.
  const baseQuery: Record<string, string | undefined> = {
    search: query.search,
    category: query.category,
    sort: query.sort,
    minRating: query.minRating ? String(query.minRating) : undefined,
    maxPrice: query.maxPrice ? String(query.maxPrice) : undefined,
    inStock: query.inStock ? 'true' : undefined,
    onSale: query.onSale ? 'true' : undefined,
  };

  const from = (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero
        title={activeCategory ? activeCategory.name : 'Our Ayurvedic Products'}
        subtitle={
          query.search
            ? `Results for “${query.search}”`
            : 'Discover pure, natural, and authentic Ayurvedic remedies crafted with ancient wisdom'
        }
      />

      {/* Sticky toolbar, as in the original. */}
      <section className="sticky top-16 z-30 border-b border-stone-200 bg-white/90 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        <div className="container mx-auto max-w-6xl px-4 py-4">
          <CatalogToolbar />
        </div>
      </section>

      <section className="py-12">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-8 lg:flex-row">
            <ProductFilters facets={facets} currencySymbol={currency} />

            <div className="flex-1">
              {pagination.total > 0 && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    Showing{' '}
                    <span className="font-semibold text-stone-900 dark:text-stone-50">{from}–{to}</span>{' '}
                    of{' '}
                    <span className="font-semibold text-stone-900 dark:text-stone-50">{pagination.total}</span>{' '}
                    product{pagination.total === 1 ? '' : 's'}
                  </p>
                </div>
              )}

              {products.length > 0 ? (
                <>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {products.map((product) => (
                      <ProductCard key={product.id} product={product} currencySymbol={currency} />
                    ))}
                  </div>
                  <Pagination pagination={pagination} basePath="/products" baseQuery={baseQuery} />
                </>
              ) : (
                <EmptyState
                  icon={query.search ? SearchX : Package}
                  title={query.search ? `Nothing matched “${query.search}”` : 'No products match these filters'}
                  description={
                    query.search
                      ? 'Try a shorter or differently spelled term — the search tolerates small typos.'
                      : 'Try widening your price range or clearing a filter.'
                  }
                  action={<ButtonLink href="/products" variant="secondary">Clear all filters</ButtonLink>}
                />
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
