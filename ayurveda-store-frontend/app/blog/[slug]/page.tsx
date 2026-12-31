/**
 * Blog post.
 *
 * A reading page: a constrained measure for the body, the cover image as a
 * banner, and related posts at the end. Drafts 404 because the public API
 * refuses to serve them.
 */
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, Tag } from 'lucide-react';
import { PostCard } from '@/components/blog/PostCard';
import { Badge } from '@/components/ui/Badge';
import { Prose } from '@/components/ui/Prose';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { resolveImageUrl } from '@/lib/api';
import { formatDate, stripHtml, truncate } from '@/lib/format';
import { getBlogPost } from '@/lib/queries';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) return { title: 'Post not found' };

  return {
    title: post.metaTitle ?? post.title,
    description: post.metaDescription ?? post.excerpt ?? truncate(stripHtml(post.body), 160),
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: 'article',
      publishedTime: post.publishedAt ?? undefined,
      images: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) notFound();

  const cover = resolveImageUrl(post.coverImageUrl);

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <article>
        {cover && (
          <div className="relative h-[280px] w-full md:h-[420px]">
            <Image src={cover} alt="" fill sizes="100vw" className="object-cover" priority />
            {/* Scrim so the page background transitions smoothly into the image. */}
            <div className="absolute inset-0 bg-gradient-to-t from-amber-50/90 to-transparent dark:from-stone-950/90" />
          </div>
        )}

        <div className="container mx-auto max-w-3xl px-4 py-12">
          <Link
            href="/blog"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:underline dark:text-amber-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to journal
          </Link>

          <header className="mb-8">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {post.categoryName && (
                <Link href={`/blog?category=${post.categorySlug}`}>
                  <Badge>{post.categoryName}</Badge>
                </Link>
              )}
              <span className="flex items-center gap-1 text-sm text-stone-500 dark:text-stone-400">
                <Clock className="h-3.5 w-3.5" />
                {post.readMinutes} min read
              </span>
            </div>

            <h1 className="text-3xl font-bold leading-tight text-stone-900 dark:text-stone-50 md:text-4xl">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="mt-4 text-lg text-stone-600 dark:text-stone-400">{post.excerpt}</p>
            )}

            <div className="mt-5 flex items-center gap-3 border-y border-stone-200 py-4 dark:border-stone-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                {post.authorName.charAt(0)}
              </div>
              <div>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">{post.authorName}</p>
                {post.publishedAt && (
                  <time dateTime={post.publishedAt} className="text-xs text-stone-500 dark:text-stone-400">
                    {formatDate(post.publishedAt)}
                  </time>
                )}
              </div>
            </div>
          </header>

          <Prose html={post.body} className="text-base leading-relaxed" />

          {post.tags.length > 0 && (
            <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-6 dark:border-stone-800">
              <Tag className="h-4 w-4 text-stone-400" />
              {post.tags.map((tag) => (
                <Link key={tag} href={`/blog?tag=${encodeURIComponent(tag)}`}>
                  <Badge tone="neutral">{tag}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      </article>

      {post.related.length > 0 && (
        <section className="border-t border-stone-200 py-16 dark:border-stone-800">
          <div className="container mx-auto max-w-6xl px-4">
            <SectionHeading title="Keep reading" align="left" className="mb-8" />
            <div className="grid gap-6 md:grid-cols-3">
              {post.related.map((item) => <PostCard key={item.id} post={item} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
