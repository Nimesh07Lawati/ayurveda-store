/**
 * Empty state.
 *
 * Every list in the app can legitimately be empty — a filter that matches
 * nothing, an empty cart, a blog with no posts in a category. Each needs to
 * say what happened and offer the way out, rather than rendering blank space
 * that reads as a broken page.
 */
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({
  icon: Icon, title, description, action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/50 px-6 py-16 text-center dark:border-stone-700 dark:bg-stone-800/30">
      <div className="mb-4 rounded-full bg-amber-100 p-4 dark:bg-amber-900/30">
        <Icon className="h-7 w-7 text-amber-700 dark:text-amber-400" />
      </div>
      <h3 className="mb-2 text-lg font-semibold text-stone-900 dark:text-stone-50">{title}</h3>
      {description && (
        <p className="mb-6 max-w-sm text-sm text-stone-600 dark:text-stone-400">{description}</p>
      )}
      {action}
    </div>
  );
}
