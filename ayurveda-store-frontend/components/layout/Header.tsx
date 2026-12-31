'use client';

/**
 * Site header.
 *
 * Keeps the original bar exactly — 64px tall, translucent with a backdrop
 * blur, leaf mark, centred links, three icon buttons on the right.
 *
 * What changed, all because the controls now have to work:
 *
 *  - Nav links come from the CMS `navigation.header` menu.
 *  - The search icon opens an inline field that submits to /products?search=,
 *    rather than being decorative.
 *  - The cart icon carries a live item count.
 *  - The account icon routes to /account or /login depending on session.
 *  - A mobile menu exists; the original hid the links below `md` with no
 *    way to reach them.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Leaf, Menu, Search, ShoppingCart, User, X } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useAuth } from '@/components/auth/AuthProvider';
import { resolveImageUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { NavItem } from '@/lib/types';

export function Header({
  storeName, logoUrl, links,
}: {
  storeName: string;
  logoUrl?: string;
  links: NavItem[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { cart, isInitialising } = useCart();
  const { user } = useAuth();

  /**
   * Both panels are keyed to the route they were opened on, rather than being
   * booleans reset by an effect. Navigating changes `pathname`, so the derived
   * flags become false on their own — no effect, no extra render, and no
   * window where the menu is still open over the new page.
   */
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null);
  const [searchOpenAt, setSearchOpenAt] = useState<string | null>(null);
  const menuOpen = menuOpenAt === pathname;
  const searchOpen = searchOpenAt === pathname;

  const [term, setTerm] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const query = term.trim();
    if (!query) return;
    router.push(`/products?search=${encodeURIComponent(query)}`);
    setSearchOpenAt(null);
    setTerm('');
  }

  const logo = resolveImageUrl(logoUrl);
  const linkBase =
    'text-sm font-medium transition-colors hover:text-amber-700 dark:hover:text-amber-500';

  return (
    <nav className="sticky top-0 z-50 border-b border-stone-200 bg-white/80 backdrop-blur dark:border-stone-800 dark:bg-stone-950/80">
      <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          {logo ? (
            <Image src={logo} alt={storeName} width={28} height={28} className="h-7 w-7 object-contain" />
          ) : (
            <Leaf className="h-6 w-6 text-amber-700 dark:text-amber-500" />
          )}
          <span className="text-xl font-semibold text-stone-900 dark:text-stone-50">{storeName}</span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => {
            const active = link.url === '/' ? pathname === '/' : pathname.startsWith(link.url);
            return (
              <Link
                key={link.id}
                href={link.url}
                target={link.opensNewTab ? '_blank' : undefined}
                rel={link.opensNewTab ? 'noopener noreferrer' : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  linkBase,
                  active
                    ? 'text-amber-700 dark:text-amber-500'
                    : 'text-stone-700 dark:text-stone-300',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpenAt(searchOpen ? null : pathname)}
            aria-label="Search products"
            aria-expanded={searchOpen}
            className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <Link
            href="/cart"
            aria-label={`Cart${cart.itemCount > 0 ? `, ${cart.itemCount} items` : ', empty'}`}
            className="relative rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <ShoppingCart className="h-5 w-5" />
            {/* Hidden until the first fetch settles, so it never flashes "0". */}
            {!isInitialising && cart.itemCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-700 px-1 text-[11px] font-bold text-white dark:bg-amber-600">
                {cart.itemCount > 99 ? '99+' : cart.itemCount}
              </span>
            )}
          </Link>

          <Link
            href={user ? '/account' : '/login'}
            aria-label={user ? 'Your account' : 'Sign in'}
            className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <User className="h-5 w-5" />
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpenAt(menuOpen ? null : pathname)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 md:hidden dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-950">
          <form onSubmit={submitSearch} className="container mx-auto max-w-6xl" role="search">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
              <input
                ref={searchInput}
                type="search"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search for Ashwagandha, Triphala, oils…"
                aria-label="Search products"
                className="w-full rounded-full border border-stone-200 bg-white py-2.5 pl-10 pr-24 text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-amber-700 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      )}

      {menuOpen && (
        <div className="border-t border-stone-200 bg-white md:hidden dark:border-stone-800 dark:bg-stone-950">
          <div className="container mx-auto flex flex-col px-4 py-2">
            {links.map((link) => (
              <Link
                key={link.id}
                href={link.url}
                className="border-b border-stone-100 py-3 text-sm font-medium text-stone-700 last:border-0 dark:border-stone-800 dark:text-stone-300"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
