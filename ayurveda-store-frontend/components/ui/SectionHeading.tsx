/**
 * Centred section heading, as used by every "Our Bestsellers" style block.
 */
import { cn } from '@/lib/cn';

export function SectionHeading({
  title, subtitle, align = 'center', className,
}: {
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  className?: string;
}) {
  return (
    <div className={cn('mb-12', align === 'center' ? 'text-center' : '', className)}>
      <h2 className="mb-4 text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
        {title}
      </h2>
      {subtitle && (
        <p className={cn(
          'text-lg text-stone-600 dark:text-stone-400',
          align === 'center' && 'mx-auto max-w-2xl',
        )}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
