/**
 * Contact page.
 *
 * Same two-column arrangement as the original — form on the left, contact
 * details and an amber CTA panel on the right — with the details now coming
 * from CMS settings and the form actually submitting.
 *
 * The FAQ section below reuses the same `faqs` data the /faq page renders, so
 * common questions are answered before someone writes in.
 */
import type { Metadata } from 'next';
import { Clock, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import { ContactForm } from '@/components/ContactForm';
import { FaqAccordion } from '@/components/FaqAccordion';
import { PageHero } from '@/components/ui/PageHero';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ButtonLink } from '@/components/ui/Button';
import { text } from '@/lib/content';
import { getFaqs, getPageBlocks, getSiteBootstrap } from '@/lib/queries';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Questions about a product, an order, or which formulation suits you? Get in touch.',
};

export default async function ContactPage() {
  const [{ settings }, blocks, faqs] = await Promise.all([
    getSiteBootstrap(),
    getPageBlocks('global'),
    getFaqs(),
  ]);

  const details = [
    { Icon: MapPin, title: 'Address', value: settings.contactAddress, href: undefined },
    { Icon: Phone, title: 'Phone', value: settings.contactPhone, href: `tel:${settings.contactPhone}` },
    { Icon: Mail, title: 'Email', value: settings.contactEmail, href: `mailto:${settings.contactEmail}` },
    { Icon: Clock, title: 'Store hours', value: settings.contactHours, href: undefined },
  ].filter((detail): detail is typeof detail & { value: string } => Boolean(detail.value));

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <PageHero
        title="Get in Touch"
        subtitle={text(
          blocks,
          'contactPageIntro',
          'Questions about a product, an order, or which formulation suits you? Send us a note — we reply within 24 hours.',
        )}
      />

      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid gap-8 lg:grid-cols-2">
            <ContactForm />

            <div className="space-y-6">
              {details.length > 0 && (
                <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-stone-800">
                  <h2 className="mb-6 text-2xl font-bold text-stone-900 dark:text-stone-50">
                    Contact information
                  </h2>
                  <div className="space-y-6">
                    {details.map(({ Icon, title, value, href }) => (
                      <div key={title} className="flex items-start gap-4">
                        <div className="shrink-0 rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                          <Icon className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-stone-900 dark:text-stone-50">{title}</h3>
                          {href ? (
                            <a
                              href={href}
                              className="text-stone-600 transition-colors hover:text-amber-700 dark:text-stone-400 dark:hover:text-amber-500"
                            >
                              {value}
                            </a>
                          ) : (
                            <p className="whitespace-pre-line text-stone-600 dark:text-stone-400">{value}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-gradient-to-br from-amber-700 to-amber-800 p-8 text-white dark:from-amber-800 dark:to-amber-950">
                <MessageSquare className="mb-3 h-8 w-8" />
                <h2 className="text-xl font-bold">Need a recommendation?</h2>
                <p className="mt-2 text-sm text-amber-100">
                  Describe your main concern and our practitioner will point you to the right
                  formulation — at no charge, with no obligation to buy.
                </p>
                <ButtonLink href="/products" variant="inverse" fullWidth className="mt-6">
                  Browse all products
                </ButtonLink>
              </div>

              <div className="rounded-2xl bg-white p-6 shadow-lg dark:bg-stone-800">
                <h3 className="font-semibold text-stone-900 dark:text-stone-50">Already ordered?</h3>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                  Check progress with your order number and email — no account needed.
                </p>
                <ButtonLink href="/track" variant="secondary" size="sm" className="mt-4">
                  Track your order
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      {faqs.length > 0 && (
        <section className="bg-amber-50 py-20 dark:bg-stone-800/50">
          <div className="container mx-auto max-w-3xl px-4">
            <SectionHeading
              title="Frequently asked questions"
              subtitle="The answers most people are looking for"
            />
            <FaqAccordion faqs={faqs.slice(0, 6)} />
            <p className="mt-8 text-center text-sm text-stone-600 dark:text-stone-400">
              Still stuck?{' '}
              <a href="#main" className="font-medium text-amber-700 hover:underline dark:text-amber-500">
                Send us a message
              </a>
              {' '}— we reply within 24 hours.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
