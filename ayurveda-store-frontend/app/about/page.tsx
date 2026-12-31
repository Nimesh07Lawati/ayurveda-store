/**
 * About page.
 *
 * Keeps its own route rather than falling through to the generic CMS page
 * handler, because it has a bespoke layout — the founder portrait with the
 * floating credential card, the values grid, the store-visit panel — that a
 * single rich-text body could not express.
 *
 * The copy is still fully CMS-driven: heading, mission, values and the entire
 * founder block come from `about` content blocks, and the visit details from
 * settings. The long-form "Our Story" prose comes from the `about` CMS page, so
 * the admin can rewrite the narrative without touching this file.
 */
import type { Metadata } from 'next';
import Image from 'next/image';
import { Award, Leaf, Mail, MapPin, Phone } from 'lucide-react';
import { PageHero } from '@/components/ui/PageHero';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Prose } from '@/components/ui/Prose';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { resolveIcon } from '@/lib/icons';
import { list, text } from '@/lib/content';
import { resolveImageUrl } from '@/lib/api';
import { getCmsPage, getPageBlocks, getSiteBootstrap, getTestimonials } from '@/lib/queries';
import type { ValueItem } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const blocks = await getPageBlocks('about');
  return {
    title: 'About Us',
    description: text(blocks, 'heroSubtitle', 'Our story, our sourcing and the people behind the formulations.'),
  };
}

export default async function AboutPage() {
  const [blocks, page, { settings }, testimonials] = await Promise.all([
    getPageBlocks('about'),
    getCmsPage('about'),
    getSiteBootstrap(),
    getTestimonials(),
  ]);

  const values = list<ValueItem>(blocks, 'values', []);
  const ownerImage = resolveImageUrl(text(blocks, 'ownerImage', '/images/owner-dik.jpeg'));
  const ownerName = text(blocks, 'ownerName', 'Our Founder');
  const practitionerQuote = testimonials.find((item) => item.authorRole?.toLowerCase().includes('physician'));

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero
        title={text(blocks, 'heroTitle', 'Our Story')}
        subtitle={text(
          blocks,
          'heroSubtitle',
          'Bringing the authentic Ayurvedic tradition of the Himalayas to households that want to feel genuinely well.',
        )}
        size="lg"
      />

      {/* ── Founder ─────────────────────────────────────────────────────── */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="relative">
              <div className="relative mx-auto h-[400px] w-[300px] overflow-hidden rounded-3xl shadow-2xl md:h-[500px] md:w-[400px]">
                {ownerImage ? (
                  <Image
                    src={ownerImage}
                    alt={ownerName}
                    fill
                    sizes="(min-width: 768px) 400px, 300px"
                    className="object-cover"
                    priority
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-amber-100 dark:bg-stone-800">
                    <Leaf className="h-16 w-16 text-amber-600" />
                  </div>
                )}
              </div>

              {/* Floating credential card, as in the original. */}
              <div className="absolute -right-2 bottom-10 rounded-xl bg-white p-4 shadow-lg dark:bg-stone-800 md:-right-4 md:bottom-12">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                    <Award className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">Experience</p>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      {text(blocks, 'ownerExperience', '20+ years in practice')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <Badge>
                <Leaf className="h-3.5 w-3.5" />
                {text(blocks, 'ownerRole', 'Founder & Ayurvedic Practitioner')}
              </Badge>

              <h2 className="text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
                {ownerName}
              </h2>

              <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                {text(blocks, 'ownerBio', '')}
              </p>

              <div className="rounded-2xl border-l-4 border-amber-500 bg-amber-50 p-5 dark:bg-stone-800/50">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-400">Our mission</p>
                <p className="mt-1 text-stone-600 dark:text-stone-400">
                  {text(blocks, 'mission', '')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Values ──────────────────────────────────────────────────────── */}
      {values.length > 0 && (
        <section className="bg-amber-50 py-20 dark:bg-stone-800/50">
          <div className="container mx-auto max-w-6xl px-4">
            <SectionHeading
              title="What we stand for"
              subtitle="The principles behind every formulation we make"
            />
            <div className="grid gap-6 md:grid-cols-3">
              {values.map((value, index) => {
                const Icon = resolveIcon(value.icon);
                return (
                  <div
                    key={`${value.title}-${index}`}
                    className="rounded-2xl bg-white p-6 text-center shadow-sm dark:bg-stone-800"
                  >
                    <div className="mx-auto mb-4 w-fit rounded-full bg-amber-100 p-4 dark:bg-amber-900/30">
                      <Icon className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-stone-900 dark:text-stone-50">
                      {value.title}
                    </h3>
                    <p className="text-sm text-stone-600 dark:text-stone-400">{value.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Long-form story, from the `about` CMS page ──────────────────── */}
      {page?.body?.trim() && (
        <section className="py-20">
          <div className="container mx-auto max-w-3xl px-4">
            <div className="rounded-2xl bg-white p-8 shadow-sm dark:bg-stone-800">
              <Prose html={page.body} />
            </div>
          </div>
        </section>
      )}

      {/* ── Practitioner endorsement ────────────────────────────────────── */}
      {practitionerQuote && (
        <section className="pb-20">
          <div className="container mx-auto max-w-3xl px-4">
            <figure className="rounded-3xl bg-gradient-to-br from-amber-700 to-amber-800 p-8 text-center text-white dark:from-amber-800 dark:to-amber-950 md:p-12">
              <blockquote className="text-lg italic md:text-xl">
                &ldquo;{practitionerQuote.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-5 text-sm text-amber-100">
                <span className="font-semibold text-white">{practitionerQuote.authorName}</span>
                {practitionerQuote.authorRole && <> · {practitionerQuote.authorRole}</>}
              </figcaption>
            </figure>
          </div>
        </section>
      )}

      {/* ── Visit us ────────────────────────────────────────────────────── */}
      <section className="border-t border-stone-200 py-20 dark:border-stone-800">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold text-stone-900 dark:text-stone-50">Visit our store</h2>
              <p className="mt-2 text-stone-600 dark:text-stone-400">
                Come in for a consultation, or reach us however suits you best.
              </p>

              <div className="mt-6 space-y-5">
                {settings.contactAddress && (
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <MapPin className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Address</h3>
                      <p className="whitespace-pre-line text-sm text-stone-600 dark:text-stone-400">
                        {settings.contactAddress}
                      </p>
                      {settings.contactHours && (
                        <p className="mt-1 text-sm text-stone-500 dark:text-stone-500">
                          {settings.contactHours}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {settings.contactPhone && (
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Phone className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Phone</h3>
                      <a
                        href={`tel:${settings.contactPhone}`}
                        className="text-sm text-stone-600 hover:text-amber-700 dark:text-stone-400"
                      >
                        {settings.contactPhone}
                      </a>
                    </div>
                  </div>
                )}

                {settings.contactEmail && (
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Mail className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Email</h3>
                      <a
                        href={`mailto:${settings.contactEmail}`}
                        className="text-sm text-stone-600 hover:text-amber-700 dark:text-stone-400"
                      >
                        {settings.contactEmail}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/contact">Send us a message</ButtonLink>
                <ButtonLink href="/products" variant="secondary">Browse products</ButtonLink>
              </div>
            </div>

            {/* The original had a grey placeholder box labelled "map". Until a
                real embed is configured, say so rather than implying one. */}
            <div className="flex h-[360px] items-center justify-center rounded-2xl bg-stone-100 shadow-inner dark:bg-stone-800">
              <div className="px-6 text-center">
                <MapPin className="mx-auto mb-3 h-10 w-10 text-amber-700/60 dark:text-amber-500/60" />
                <p className="font-medium text-stone-700 dark:text-stone-300">
                  {settings.contactAddress ?? 'Kathmandu, Nepal'}
                </p>
                <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                  Map embed coming soon
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
