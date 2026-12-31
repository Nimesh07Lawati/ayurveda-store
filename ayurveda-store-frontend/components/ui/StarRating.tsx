/**
 * Star rating.
 *
 * Renders five stars with the filled count derived from the rating, matching
 * the original cards' `fill-amber-500 text-amber-500` treatment.
 *
 * The visual stars are `aria-hidden` and a text equivalent is exposed to
 * assistive technology, because "★★★★☆" announced star-by-star is noise.
 */
import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

export function StarRating({
  rating, count, size = 'sm', showValue = true, className,
}: {
  rating: number;
  count?: number;
  size?: 'xs' | 'sm' | 'md';
  showValue?: boolean;
  className?: string;
}) {
  const dimension = { xs: 'h-3 w-3', sm: 'h-4 w-4', md: 'h-5 w-5' }[size];
  const rounded = Math.round(rating);

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <span className="flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              dimension,
              star <= rounded
                ? 'fill-amber-500 text-amber-500'
                : 'text-stone-300 dark:text-stone-600',
            )}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-xs text-stone-600 dark:text-stone-400">
          {rating > 0 ? rating.toFixed(1) : '—'}
          {count !== undefined && count > 0 && ` (${count})`}
        </span>
      )}
      <span className="sr-only">
        {rating > 0
          ? `Rated ${rating.toFixed(1)} out of 5${count ? ` from ${count} reviews` : ''}`
          : 'Not yet rated'}
      </span>
    </div>
  );
}
