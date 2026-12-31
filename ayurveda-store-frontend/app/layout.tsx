/**
 * Root layout.
 *
 * Fetches the shared chrome once per render from `/content/bootstrap` — one
 * request for settings, navigation, global blocks and categories, instead of
 * four — then hands it to the header and footer.
 *
 * `generateMetadata` reads the store name and description from the same CMS
 * settings, so changing the browser-tab title is an admin action rather than a
 * code change.
 *
 * The two client providers wrap everything because the header depends on both:
 * `CartProvider` for the item badge, `AuthProvider` for the account link.
 */
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartProvider } from '@/components/cart/CartProvider';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { SettingsProvider } from '@/components/layout/SettingsProvider';
import { getSiteBootstrap } from '@/lib/queries';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSiteBootstrap();
  const storeName = settings.storeName ?? 'AyurVeda Store';
  const tagline = settings.storeTagline ?? 'Premium Ayurvedic Products';

  return {
    // `template` gives inner pages "Product Name · AyurVeda Store" for free.
    title: { default: `${storeName} — ${tagline}`, template: `%s · ${storeName}` },
    description:
      settings.storeDescription ??
      'Discover authentic Ayurvedic products for natural wellness and holistic health.',
    keywords: ['ayurveda', 'natural wellness', 'herbal products', 'ayurvedic medicine', 'holistic health'],
    openGraph: {
      title: `${storeName} — ${tagline}`,
      description: settings.storeDescription ?? '',
      type: 'website',
    },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { settings, navigation, blocks } = await getSiteBootstrap();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <SettingsProvider settings={settings}>
        <AuthProvider>
          <CartProvider>
            {/* Lets keyboard and screen-reader users jump the nav. */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-amber-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
            >
              Skip to content
            </a>

            <AnnouncementBar
              enabled={Boolean(settings.announcementEnabled)}
              text={settings.announcementText}
              href={settings.announcementLink}
            />

            <Header
              storeName={settings.storeName ?? 'AyurVeda'}
              logoUrl={settings.storeLogoUrl}
              links={navigation.header ?? []}
            />

            <main id="main">{children}</main>

            <Footer settings={settings} navigation={navigation} blocks={blocks} />
          </CartProvider>
        </AuthProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
