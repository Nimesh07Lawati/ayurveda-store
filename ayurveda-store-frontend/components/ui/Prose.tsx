/**
 * Rich-text container for CMS HTML bodies (pages and blog posts).
 *
 * The project has no @tailwindcss/typography plugin, so element styles are
 * declared here with arbitrary variants. Keeping them in one component means
 * every CMS body renders identically.
 *
 * On trust: this HTML is written by the store's own admins in the CMS, not by
 * the public, so it is rendered as authored. If untrusted authors ever gain
 * CMS access, sanitise server-side before this point — `dangerouslySetInnerHTML`
 * does no escaping.
 */
import { cn } from '@/lib/cn';

export function Prose({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        'text-stone-600 dark:text-stone-400',
        '[&>h2]:mb-3 [&>h2]:mt-8 [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-stone-900 dark:[&>h2]:text-stone-50',
        '[&>h3]:mb-2 [&>h3]:mt-6 [&>h3]:text-xl [&>h3]:font-semibold [&>h3]:text-stone-900 dark:[&>h3]:text-stone-50',
        '[&>p]:mb-4 [&>p]:leading-relaxed',
        '[&>ul]:mb-4 [&>ul]:list-disc [&>ul]:pl-6 [&>ol]:mb-4 [&>ol]:list-decimal [&>ol]:pl-6',
        '[&>ul>li]:mb-1.5 [&>ol>li]:mb-1.5',
        '[&_a]:font-medium [&_a]:text-amber-700 [&_a]:underline hover:[&_a]:text-amber-800 dark:[&_a]:text-amber-500',
        '[&_strong]:font-semibold [&_strong]:text-stone-900 dark:[&_strong]:text-stone-200',
        '[&_em]:italic',
        '[&>blockquote]:my-6 [&>blockquote]:border-l-4 [&>blockquote]:border-amber-500 [&>blockquote]:pl-4 [&>blockquote]:italic',
        '[&>*:first-child]:mt-0',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
