/**
 * Pagination.
 *
 * Preserves the original's rounded-lg buttons with the amber active page, but
 * renders real links so a page can be bookmarked, shared and crawled — the
 * original rendered inert `<button>` elements.
 *
 * `baseQuery` carries the active filters through, so paging a filtered list
 * does not silently reset it.
 */
import Link from 'next/link';
import { cn } from '@/lib/cn';
import type { Pagination as PaginationMeta } from '@/lib/types';

const WINDOW = 2;

export function Pagination({
  pagination, basePath, baseQuery = {},
}: {
  pagination: PaginationMeta;
  basePath: string;
  baseQuery?: Record<string, string | undefined>;
}) {
  const { page, totalPages, hasPrevPage, hasNextPage } = pagination;
  if (totalPages <= 1) return null;

  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(baseQuery)) {
      if (value) params.set(key, value);
    }
    if (target > 1) params.set('page', String(target));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  const from = Math.max(1, page - WINDOW);
  const to = Math.min(totalPages, page + WINDOW);
  const pages = Array.from({ length: to - from + 1 }, (_, index) => from + index);

  const stepClasses =
    'rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium transition-colors ' +
    'dark:border-stone-700';

  return (
    <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
      {hasPrevPage ? (
        <Link href={href(page - 1)} className={cn(stepClasses, 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800')}>
          Previous
        </Link>
      ) : (
        <span className={cn(stepClasses, 'cursor-not-allowed text-stone-400 dark:text-stone-600')} aria-disabled="true">
          Previous
        </span>
      )}

      {from > 1 && (
        <>
          <Link href={href(1)} className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800">1</Link>
          {from > 2 && <span className="px-1 text-stone-400">…</span>}
        </>
      )}

      {pages.map((target) =>
        target === page ? (
          <span
            key={target}
            aria-current="page"
            className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white dark:bg-amber-600"
          >
            {target}
          </span>
        ) : (
          <Link
            key={target}
            href={href(target)}
            className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
          >
            {target}
          </Link>
        ),
      )}

      {to < totalPages && (
        <>
          {to < totalPages - 1 && <span className="px-1 text-stone-400">…</span>}
          <Link href={href(totalPages)} className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800">
            {totalPages}
          </Link>
        </>
      )}

      {hasNextPage ? (
        <Link href={href(page + 1)} className={cn(stepClasses, 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800')}>
          Next
        </Link>
      ) : (
        <span className={cn(stepClasses, 'cursor-not-allowed text-stone-400 dark:text-stone-600')} aria-disabled="true">
          Next
        </span>
      )}
    </nav>
  );
}
