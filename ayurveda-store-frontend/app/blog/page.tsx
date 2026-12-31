/**
 * Blog index.
 *
 * The original `app/blog/page.tsx` was a byte-for-byte copy of the homepage —
 * it rendered the hero, the product grid and the stats band under a /blog URL.
 * This replaces it with the real thing.
 *
 * The newest post is given a wider featured slot, with the rest in a
 * three-column grid; category and tag filters read from the URL, matching the
 * product listing's approach.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { PostCard } from '@/components/blog/PostCard';
import { PageHero } from '@/components/ui/PageHero';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getBlogCategories, getBlogPosts, getBlogTags } from '@/lib/queries';

export const metadata: Metadata = {
  title: 'Wellness Journal',
  description: 'Ayurvedic wisdom, herb guides and seasonal routines from our practitioners.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const query = {
    page: Number(one(params.page)) || 1,
    limit: 9,
    category: one(params.category),
    tag: one(params.tag),
    search: one(params.search),
  };

  const [{ posts, pagination }, categories, tags] = await Promise.all([
    getBlogPosts(query),
    getBlogCategories(),
    getBlogTags(),
  ]);

  const activeCategory = categories.find((category) => category.slug === query.category);
  const isFiltered = Boolean(query.category || query.tag || query.search);

  // Only promote a post to the wide slot on the unfiltered first page —
  // elsewhere a "featured" item would be an arbitrary emphasis.
  const showFeatured = pagination.page === 1 && !isFiltered && posts.length > 3;
  const [lead, ...rest] = showFeatured ? posts : [null, ...posts];

  const baseQuery = { category: query.category, tag: query.tag, search: query.search };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero
        title={activeCategory ? activeCategory.name : 'Wellness Journal'}
        subtitle={
          activeCategory?.description ??
          (query.tag
            ? `Posts tagged “${query.tag}”`
            : 'Ayurvedic wisdom, herb guides and seasonal routines from our practitioners')
        }
      />

      <div className="container mx-auto max-w-6xl px-4 py-12">
        {/* Category pills — a compact filter that suits a handful of options. */}
        {categories.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2">
            <Link
              href="/blog"
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                !query.category
                  ? 'bg-amber-700 text-white dark:bg-amber-600'
                  : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-stone-700'
              }`}
            >
              All posts
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/blog?category=${category.slug}`}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  query.category === category.slug
                    ? 'bg-amber-700 text-white dark:bg-amber-600'
                    : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-stone-700'
                }`}
              >
                {category.name}
                <span className="ml-1.5 opacity-60">{category.postCount}</span>
              </Link>
            ))}
          </div>
        )}

        {posts.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={isFiltered ? 'No posts match' : 'No posts published yet'}
            description={
              isFiltered
                ? 'Try another category, or browse everything.'
                : 'Our practitioners are writing. Check back soon.'
            }
            action={isFiltered ? <ButtonLink href="/blog" variant="secondary">View all posts</ButtonLink> : undefined}
          />
        ) : (
          <>
            {lead && (
              <div className="mb-8">
                <PostCard post={lead} featured />
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.filter(Boolean).map((post) => (
                <PostCard key={post!.id} post={post!} />
              ))}
            </div>

            <Pagination pagination={pagination} basePath="/blog" baseQuery={baseQuery} />
          </>
        )}

        {tags.length > 0 && (
          <div className="mt-16 border-t border-stone-200 pt-8 dark:border-stone-800">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Browse by topic
            </h2>
            <div className="flex flex-wrap gap-2">
              {tags.map(({ tag, postCount }) => (
                <Link key={tag} href={`/blog?tag=${encodeURIComponent(tag)}`}>
                  <Badge tone={query.tag === tag ? 'green' : 'neutral'}>
                    {tag} <span className="opacity-60">{postCount}</span>
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
