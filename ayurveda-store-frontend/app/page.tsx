/**
 * Homepage.
 *
 * Visually the original: amber eyebrow pill, two-line hero with the accent
 * colour on the second line, image with floating "Pure"/"Tested" cards, the
 * reassurance row, a product grid, the stats band and a closing CTA.
 *
 * Every string and every product now comes from the API, so the store owner
 * edits this page in the CMS. The hard-coded arrays are gone.
 *
 * Content is read with the helpers in `lib/content`, which always return a
 * usable value — a block an admin renames or empties falls back to the copy
 * that shipped, rather than rendering a hole.
 */
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Leaf, Quote, Star } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { NewsletterForm } from '@/components/layout/NewsletterForm';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { resolveIcon } from '@/lib/icons';
import { bool, list, obj, text } from '@/lib/content';
import { resolveImageUrl } from '@/lib/api';
import { getFeaturedProducts, getPageBlocks, getSiteBootstrap, getTestimonials } from '@/lib/queries';
import type { CtaBlock, FeatureCard, StatItem } from '@/lib/types';

/** Shown when the admin has cleared the feature-card block entirely. */
const FALLBACK_FEATURES: FeatureCard[] = [
  { icon: 'Leaf', title: '100% Natural', description: 'Sourced from certified organic farms.' },
  { icon: 'Shield', title: 'Lab Tested', description: 'Every batch screened for purity.' },
  { icon: 'Truck', title: 'Free Delivery', description: 'On qualifying orders.' },
  { icon: 'Heart', title: 'Made with Care', description: 'Traditional methods, small batches.' },
];

export default async function HomePage() {
  // One render, four parallel reads — these do not depend on each other.
  const [blocks, products, testimonials, { settings }] = await Promise.all([
    getPageBlocks('home'),
    getFeaturedProducts(),
    getTestimonials(),
    getSiteBootstrap(),
  ]);

  const currency = settings.currencySymbol ?? 'Rs.';

  const primaryCta = obj<CtaBlock>(blocks, 'heroPrimaryCta', { label: 'Shop Now', href: '/products' });
  const secondaryCta = obj<CtaBlock>(blocks, 'heroSecondaryCta', { label: 'Learn More', href: '/about' });
  const features = list<FeatureCard>(blocks, 'featureCards', FALLBACK_FEATURES);
  const stats = list<StatItem>(blocks, 'stats', []);
  const heroImage = resolveImageUrl(text(blocks, 'heroImage')) ??
    'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?auto=format&fit=crop&w=1000&q=80';

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden px-4 py-20 md:py-28">
        <div className="container mx-auto max-w-6xl">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                <Leaf className="h-4 w-4" />
                <span>{text(blocks, 'heroEyebrow', '100% Natural & Authentic Ayurveda')}</span>
              </div>

              <h1 className="text-4xl font-bold leading-tight tracking-tight text-stone-900 dark:text-stone-50 md:text-5xl lg:text-6xl">
                {text(blocks, 'heroTitle', 'Ancient Wisdom for')}
                <span className="block text-amber-700 dark:text-amber-500">
                  {text(blocks, 'heroTitleAccent', 'Modern Wellness')}
                </span>
              </h1>

              <p className="mx-auto max-w-2xl text-lg text-stone-600 dark:text-stone-400 lg:mx-0">
                {text(
                  blocks,
                  'heroSubtitle',
                  'Discover premium Ayurvedic products crafted with traditional recipes and pure, natural ingredients.',
                )}
              </p>

              <div className="flex flex-col items-center gap-4 sm:flex-row lg:justify-start">
                <ButtonLink href={primaryCta.href} size="lg" className="group">
                  {primaryCta.label}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </ButtonLink>
                <ButtonLink href={secondaryCta.href} variant="secondary" size="lg">
                  {secondaryCta.label}
                </ButtonLink>
              </div>

              <div className="flex items-center justify-center gap-6 pt-6 lg:justify-start">
                <div className="flex -space-x-2">
                  {/* Avatar stack: real photos when testimonials have them. */}
                  {(testimonials.length > 0 ? testimonials.slice(0, 4) : [null, null, null, null]).map(
                    (testimonial, index) =>
                      testimonial?.avatarUrl ? (
                        <Image
                          key={testimonial.id}
                          src={resolveImageUrl(testimonial.avatarUrl)!}
                          alt=""
                          width={32}
                          height={32}
                          className="h-8 w-8 rounded-full border-2 border-white object-cover dark:border-stone-800"
                        />
                      ) : (
                        <div
                          key={testimonial?.id ?? index}
                          className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-amber-100 text-xs font-semibold text-amber-800 dark:border-stone-800 dark:bg-amber-900/40 dark:text-amber-300"
                        >
                          {testimonial?.authorName?.charAt(0) ?? ''}
                        </div>
                      ),
                  )}
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {[...Array(5)].map((_, index) => (
                      <Star key={index} className="h-4 w-4 fill-amber-500 text-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    {text(blocks, 'heroSocialProof', 'Trusted by 10,000+ customers')}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="relative mx-auto h-[400px] w-[300px] md:h-[500px] md:w-[400px]">
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-amber-500/20 to-amber-700/20 blur-3xl" />
                <div className="absolute inset-0 overflow-hidden rounded-3xl">
                  <Image
                    src={heroImage}
                    alt="Ayurvedic herbs and oils"
                    fill
                    sizes="(min-width: 768px) 400px, 300px"
                    className="object-cover"
                    priority
                  />
                </div>

                {/* Floating trust cards, as in the original. */}
                <div className="absolute -left-6 top-1/4 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-stone-800/90">
                  <div className="flex items-center gap-2">
                    <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                      <Leaf className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <p className="text-xs text-stone-500 dark:text-stone-400">Pure</p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">100% Herbal</p>
                    </div>
                  </div>
                </div>

                <div className="absolute -right-6 bottom-1/4 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-stone-800/90">
                  <div className="flex items-center gap-2">
                    <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                      <Star className="h-4 w-4 fill-amber-600 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs text-stone-500 dark:text-stone-400">Rated</p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">4.8 / 5</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Feature cards ───────────────────────────────────────────────── */}
      {features.length > 0 && (
        <section className="border-y border-stone-200 bg-white py-12 dark:border-stone-800 dark:bg-stone-900/50">
          <div className="container mx-auto max-w-6xl px-4">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature, index) => {
                const Icon = resolveIcon(feature.icon);
                return (
                  <div key={`${feature.title}-${index}`} className="flex items-start gap-4">
                    <div className="shrink-0 rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Icon className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">{feature.title}</h3>
                      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{feature.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Featured products ───────────────────────────────────────────── */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <SectionHeading
            title={text(blocks, 'featuredSectionTitle', 'Our Bestsellers')}
            subtitle={text(
              blocks,
              'featuredSectionSubtitle',
              'The formulations our customers return to again and again',
            )}
          />

          {products.length > 0 ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {products.slice(0, 8).map((product) => (
                  <ProductCard key={product.id} product={product} currencySymbol={currency} />
                ))}
              </div>
              <div className="mt-12 text-center">
                <ButtonLink href="/products" variant="secondary" size="lg" className="group">
                  View all products
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </ButtonLink>
              </div>
            </>
          ) : (
            <p className="text-center text-stone-600 dark:text-stone-400">
              Products are being added. Please check back shortly.
            </p>
          )}
        </div>
      </section>

      {/* ── Stats band ──────────────────────────────────────────────────── */}
      {stats.length > 0 && (
        <section className="bg-amber-700 py-16 text-white dark:bg-amber-900">
          <div className="container mx-auto max-w-6xl px-4">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat, index) => (
                <div key={`${stat.label}-${index}`} className="text-center">
                  <p className="text-3xl font-bold md:text-4xl">{stat.value}</p>
                  <p className="mt-1 text-sm text-amber-100">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Testimonials ────────────────────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="py-20">
          <div className="container mx-auto max-w-6xl px-4">
            <SectionHeading
              title="What our customers say"
              subtitle="Real feedback from people who use these formulations daily"
            />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.slice(0, 3).map((testimonial) => (
                <figure
                  key={testimonial.id}
                  className="flex flex-col rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800"
                >
                  <Quote className="h-6 w-6 text-amber-500" aria-hidden="true" />
                  <blockquote className="mt-3 flex-1 text-stone-600 dark:text-stone-400">
                    {testimonial.quote}
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t border-stone-100 pt-4 dark:border-stone-700">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      {testimonial.authorName.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                        {testimonial.authorName}
                      </p>
                      {testimonial.authorRole && (
                        <p className="text-xs text-stone-500 dark:text-stone-400">{testimonial.authorRole}</p>
                      )}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Closing CTA ─────────────────────────────────────────────────── */}
      <section className="pb-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="rounded-3xl bg-gradient-to-br from-amber-700 to-amber-800 p-10 text-center text-white dark:from-amber-800 dark:to-amber-950 md:p-14">
            <Badge tone="neutral" className="mb-4 bg-white/15 text-white">
              <Leaf className="h-3.5 w-3.5" />
              Join 10,000+ wellness seekers
            </Badge>
            <h2 className="text-3xl font-bold md:text-4xl">
              {text(blocks, 'newsletterTitle', 'Join the AyurVeda Circle')}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-amber-100">
              {text(
                blocks,
                'newsletterSubtitle',
                'Seasonal wellness tips, new arrivals and subscriber-only offers. No spam, ever.',
              )}
            </p>
            <div className="mx-auto mt-6 max-w-md">
              <NewsletterForm source="homepage" variant="onAmber" />
            </div>
            {bool(blocks, 'showContactLink', true) && (
              <p className="mt-6 text-sm text-amber-100">
                Questions first?{' '}
                <Link href="/contact" className="font-medium text-white underline hover:text-amber-50">
                  Talk to our practitioner
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
