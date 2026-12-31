/**
 * CMS page route.
 *
 * Serves every long-form document the admin manages in the CMS — Privacy,
 * Shipping, Returns, FAQ and anything new they create — from a single route,
 * so adding a page is purely a content action with no deploy.
 *
 * Next matches static segments before dynamic ones, so /cart, /blog, /products
 * and the rest still resolve to their own files; only unmatched paths reach
 * here, and an unknown slug 404s.
 *
 * The FAQ slug additionally renders the `faqs` table beneath its body, since
 * those live in their own CMS section rather than in the page HTML.
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { Prose } from '@/components/ui/Prose';
import { FaqAccordion } from '@/components/FaqAccordion';
import { formatDate, stripHtml, truncate } from '@/lib/format';
import { getCmsPage, getFaqs } from '@/lib/queries';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCmsPage(slug);
  if (!page) return { title: 'Page not found' };

  return {
    title: page.metaTitle ?? page.title,
    description: page.metaDescription ?? page.excerpt ?? truncate(stripHtml(page.body), 160),
  };
}

export default async function CmsPageRoute({ params }: { params: Params }) {
  const { slug } = await params;

  const page = await getCmsPage(slug);
  if (!page) notFound();

  // Only the FAQ page needs its companion dataset.
  const faqs = slug === 'faq' ? await getFaqs() : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero title={page.title} subtitle={page.excerpt ?? undefined} size="sm" />

      <div className="container mx-auto max-w-3xl px-4 py-12">
        {page.body.trim() && (
          <div className="rounded-2xl bg-white p-8 shadow-sm dark:bg-stone-800">
            <Prose html={page.body} />
          </div>
        )}

        {faqs.length > 0 && (
          <div className={page.body.trim() ? 'mt-8' : ''}>
            <FaqAccordion faqs={faqs} />
          </div>
        )}

        <p className="mt-8 text-center text-xs text-stone-500 dark:text-stone-400">
          Last updated {formatDate(page.updatedAt)}
        </p>
      </div>
    </div>
  );
}
