/**
 * Announcement strip above the header.
 *
 * Entirely CMS-controlled: the admin toggles `announcement_enabled` and sets
 * the text and link, so a seasonal promo needs no deploy. Renders nothing when
 * disabled or empty, rather than an empty bar.
 */
import Link from 'next/link';
import { Sparkles } from 'lucide-react';

export function AnnouncementBar({ text, href, enabled }: { text?: string; href?: string; enabled?: boolean }) {
  if (!enabled || !text?.trim()) return null;

  const content = (
    <span className="flex items-center justify-center gap-2 text-center">
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );

  return (
    <div className="bg-amber-800 px-4 py-2 text-xs font-medium text-amber-50 dark:bg-amber-950">
      <div className="container mx-auto max-w-6xl">
        {href ? (
          <Link href={href} className="block transition-opacity hover:opacity-80">{content}</Link>
        ) : (
          content
        )}
      </div>
    </div>
  );
}
