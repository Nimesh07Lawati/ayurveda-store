/**
 * Site footer.
 *
 * Keeps the original four-column grid and copyright rule. Every string now
 * comes from the CMS: the blurb and copyright from `global` content blocks,
 * the two link columns from the navigation menus, and the contact details from
 * settings — so the footer's phone number is changed in the admin panel, not
 * in this file.
 *
 * A newsletter box replaces nothing; it was promised by the homepage copy but
 * had no form anywhere.
 */
import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Instagram, Leaf, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { NewsletterForm } from '@/components/layout/NewsletterForm';
import { resolveImageUrl } from '@/lib/api';
import { text } from '@/lib/content';
import type { ContentBlocks, Navigation, SiteSettings } from '@/lib/types';

export function Footer({
  settings, navigation, blocks,
}: {
  settings: SiteSettings;
  navigation: Navigation;
  blocks: ContentBlocks;
}) {
  const storeName = settings.storeName ?? 'AyurVeda';
  const logo = resolveImageUrl(settings.storeLogoUrl);

  const socials = [
    { href: settings.socialFacebook, Icon: Facebook, label: 'Facebook' },
    { href: settings.socialInstagram, Icon: Instagram, label: 'Instagram' },
    { href: settings.socialYoutube, Icon: Youtube, label: 'YouTube' },
  ].filter((social): social is { href: string; Icon: typeof Facebook; label: string } =>
    Boolean(social.href),
  );

  const columns = [
    { title: 'Quick Links', items: navigation.footerQuickLinks ?? [] },
    { title: 'Support', items: navigation.footerSupport ?? [] },
  ].filter((column) => column.items.length > 0);

  return (
    <footer className="border-t border-stone-200 bg-white py-12 dark:border-stone-800 dark:bg-stone-950">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-4 flex items-center gap-2">
              {logo ? (
                <Image src={logo} alt={storeName} width={24} height={24} className="h-6 w-6 object-contain" />
              ) : (
                <Leaf className="h-6 w-6 text-amber-700 dark:text-amber-500" />
              )}
              <span className="text-lg font-semibold text-stone-900 dark:text-stone-50">{storeName}</span>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {text(blocks, 'footerAbout', 'Bringing ancient Ayurvedic wisdom to modern wellness seekers.')}
            </p>

            {socials.length > 0 && (
              <div className="mt-4 flex gap-2">
                {socials.map(({ href, Icon, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="rounded-full bg-stone-100 p-2 text-stone-600 transition-colors hover:bg-amber-100 hover:text-amber-700 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-amber-900/30 dark:hover:text-amber-400"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">{column.title}</h4>
              <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
                {column.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.url}
                      target={item.opensNewTab ? '_blank' : undefined}
                      rel={item.opensNewTab ? 'noopener noreferrer' : undefined}
                      className="transition-colors hover:text-amber-700 dark:hover:text-amber-500"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Contact</h4>
            <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
              {settings.contactEmail && (
                <li className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                  <a href={`mailto:${settings.contactEmail}`} className="hover:text-amber-700 dark:hover:text-amber-500">
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {settings.contactPhone && (
                <li className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                  <a href={`tel:${settings.contactPhone}`} className="hover:text-amber-700 dark:hover:text-amber-500">
                    {settings.contactPhone}
                  </a>
                </li>
              )}
              {settings.contactAddress && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                  <span className="whitespace-pre-line">{settings.contactAddress}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-amber-50 p-6 dark:bg-stone-800/50">
          <div className="flex flex-col items-center gap-4 md:flex-row md:justify-between">
            <div>
              <h4 className="font-semibold text-stone-900 dark:text-stone-50">
                {text(blocks, 'newsletterTitle', 'Join the AyurVeda Circle')}
              </h4>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                Seasonal wellness tips and subscriber-only offers. No spam, ever.
              </p>
            </div>
            <div className="w-full md:max-w-sm">
              <NewsletterForm source="footer" />
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-stone-200 pt-8 text-center text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
          © {new Date().getFullYear()} {text(blocks, 'footerCopyright', `${storeName}. All rights reserved.`)}
        </div>
      </div>
    </footer>
  );
}
