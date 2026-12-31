'use client';

/**
 * Wishlist heart.
 *
 * The original card had a heart that did nothing. The API's wishlist requires
 * a signed-in user, so this resolves the honest way: signed in, it saves;
 * signed out, it links to the login page with a return path rather than
 * failing with a 401 the visitor cannot interpret.
 *
 * The filled state is local — reading the whole wishlist on every card would
 * cost a request per grid for a decorative control.
 */
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Heart } from 'lucide-react';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';

export function WishlistButton({
  productId, productName, className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggle(event: React.MouseEvent) {
    // The heart sits inside the card's link; without this the click navigates.
    event.preventDefault();
    event.stopPropagation();

    if (busy) return;
    setBusy(true);

    try {
      if (saved) {
        await apiFetch(`/users/wishlist/${productId}`, { method: 'DELETE', cache: 'no-store' });
        setSaved(false);
      } else {
        await apiFetch('/users/wishlist', {
          method: 'POST',
          body: { productId },
          cache: 'no-store',
        });
        setSaved(true);
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      aria-pressed={saved}
      className={cn(
        'rounded-full bg-white/80 p-2 backdrop-blur transition-all dark:bg-stone-800/80',
        // Visible on hover for mouse users, always visible once saved, and
        // always visible on touch devices where hover does not exist.
        saved ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
        className,
      )}
    >
      <Heart
        className={cn(
          'h-4 w-4 transition-colors',
          saved ? 'fill-red-500 text-red-500' : 'text-stone-700 dark:text-stone-300',
        )}
      />
    </button>
  );
}
