'use client';

/**
 * Search field and sort selector above the product grid.
 *
 * Both write to the URL so the server component can read them — see
 * ProductFilters for why filter state lives there.
 *
 * The search input is debounced (400ms) rather than submitting on every
 * keystroke; without it, typing "ashwagandha" would issue eleven queries.
 */
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Search, X } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'popular', label: 'Best selling' },
  { value: 'name_asc', label: 'Name: A-Z' },
];

const DEBOUNCE_MS = 400;

export function CatalogToolbar() {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const urlSearch = params.get('search') ?? '';
  const [term, setTerm] = useState(urlSearch);
  const [syncedWith, setSyncedWith] = useState(urlSearch);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Keep the field in step when the URL changes from elsewhere — a category
   * link, the header search, the back button.
   *
   * Adjusted during render rather than in an effect: React re-runs this
   * component immediately without committing the first pass, so the input
   * never paints with the stale term. An effect would paint the old value for
   * one frame and cost an extra render.
   */
  if (urlSearch !== syncedWith) {
    setSyncedWith(urlSearch);
    setTerm(urlSearch);
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function commit(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value.trim()) next.set('search', value.trim());
    else next.delete('search');
    next.delete('page');

    startTransition(() => {
      const query = next.toString();
      router.push(query ? `/products?${query}` : '/products', { scroll: false });
    });
  }

  function handleChange(value: string) {
    setTerm(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(value), DEBOUNCE_MS);
  }

  function handleSort(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === 'featured') next.delete('sort');
    else next.set('sort', value);
    next.delete('page');

    startTransition(() => {
      const query = next.toString();
      router.push(query ? `/products?${query}` : '/products', { scroll: false });
    });
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (timer.current) clearTimeout(timer.current);
          commit(term);
        }}
        className="relative flex-1"
      >
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={term}
          onChange={(event) => handleChange(event.target.value)}
          placeholder="Search products…"
          aria-label="Search products"
          className="w-full rounded-full border border-stone-200 bg-white py-2 pl-10 pr-10 text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2">
          {isPending ? (
            <Spinner className="text-stone-400" />
          ) : term ? (
            <button type="button" onClick={() => { setTerm(''); commit(''); }} aria-label="Clear search">
              <X className="h-4 w-4 text-stone-400 hover:text-stone-600" />
            </button>
          ) : null}
        </span>
      </form>

      <div className="relative shrink-0">
        <label htmlFor="sort" className="sr-only">Sort products</label>
        <select
          id="sort"
          value={params.get('sort') ?? 'featured'}
          onChange={(event) => handleSort(event.target.value)}
          className="appearance-none rounded-full border border-stone-200 bg-white py-2 pl-4 pr-10 text-sm font-medium text-stone-700 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>Sort by: {option.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
      </div>
    </div>
  );
}
