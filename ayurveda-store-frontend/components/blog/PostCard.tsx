/**
 * Blog post card.
 *
 * Mirrors the product card's construction — rounded-2xl, image zoom on hover,
 * category chip, clamped excerpt — so the blog feels like the same site rather
 * than a bolted-on section.
 */
import Image from 'next/image';
import Link from 'next/link';
import { BookOpen, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { resolveImageUrl } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { BlogPostSummary } from '@/lib/types';

export function PostCard({ post, featured }: { post: BlogPostSummary; featured?: boolean }) {
  const image = resolveImageUrl(post.coverImageUrl);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:shadow-xl dark:bg-stone-800">
      <Link
        href={`/blog/${post.slug}`}
        className={`relative block overflow-hidden ${featured ? 'h-64' : 'h-48'}`}
      >
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes={featured ? '(min-width: 1024px) 66vw, 100vw' : '(min-width: 1024px) 33vw, 100vw'}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-amber-50 dark:bg-stone-700">
            <BookOpen className="h-10 w-10 text-amber-600/50" />
          </div>
        )}
        {post.isFeatured && (
          <span className="absolute left-3 top-3">
            <Badge tone="solid-green">Featured</Badge>
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {post.categoryName && (
            <Link href={`/blog?category=${post.categorySlug}`}>
              <Badge className="px-2 py-0.5">{post.categoryName}</Badge>
            </Link>
          )}
          <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
            <Clock className="h-3 w-3" />
            {post.readMinutes} min read
          </span>
        </div>

        <h3 className={`mb-2 font-semibold text-stone-900 dark:text-stone-50 ${featured ? 'text-2xl' : 'text-lg'}`}>
          <Link href={`/blog/${post.slug}`} className="hover:text-amber-700 dark:hover:text-amber-500">
            {post.title}
          </Link>
        </h3>

        <p className="mb-4 line-clamp-3 text-sm text-stone-600 dark:text-stone-400">{post.excerpt}</p>

        <div className="mt-auto flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
          <span>{post.authorName}</span>
          {post.publishedAt && <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>}
        </div>
      </div>
    </article>
  );
}
