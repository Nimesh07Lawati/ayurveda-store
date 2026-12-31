'use client';

/**
 * One line in the cart.
 *
 * Quantity changes go straight to the API and the whole cart comes back
 * recalculated, so the row and the totals can never disagree.
 *
 * A line whose product is out of stock or delisted is flagged in place and in
 * red, because the checkout button is disabled until it is resolved — the
 * visitor needs to know which row is the problem.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { AlertCircle, Minus, Package, Plus, Trash2 } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { Spinner } from '@/components/ui/Spinner';
import { resolveImageUrl } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { CartItem } from '@/lib/types';

export function CartLineItem({ item, currencySymbol }: { item: CartItem; currencySymbol: string }) {
  const { updateItem, removeItem } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const image = resolveImageUrl(item.imageUrl);
  const ceiling = item.availableStock ?? 99;
  const hasProblem = item.exceedsStock || !item.isActive;

  async function change(quantity: number) {
    setBusy(true);
    setError(null);
    try {
      await updateItem(item.id, quantity);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update quantity.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await removeItem(item.id);
    } catch {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn(
        'flex gap-4 rounded-2xl bg-white p-4 shadow-sm transition-opacity dark:bg-stone-800',
        busy && 'opacity-60',
        hasProblem && 'ring-1 ring-red-300 dark:ring-red-900/60',
      )}
    >
      <Link
        href={`/products/${item.slug}`}
        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-700"
      >
        {image ? (
          <Image src={image} alt={item.name} fill sizes="96px" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Package className="h-7 w-7 text-stone-400" />
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-stone-900 dark:text-stone-50">
              <Link href={`/products/${item.slug}`} className="hover:text-amber-700 dark:hover:text-amber-500">
                {item.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
              {formatPrice(item.unitPrice, currencySymbol)}
              {item.unitLabel && item.unitLabel !== 'unit' && ` · ${item.unitLabel}`}
            </p>
          </div>

          <button
            type="button"
            onClick={remove}
            disabled={busy}
            aria-label={`Remove ${item.name} from cart`}
            className="rounded-full p-2 text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        {hasProblem && (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {!item.isActive
              ? 'No longer available — please remove this item'
              : `Only ${item.availableStock} in stock`}
          </p>
        )}
        {error && (
          <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <div className="flex items-center rounded-full border border-stone-200 dark:border-stone-700">
            <button
              type="button"
              onClick={() => change(item.quantity - 1)}
              disabled={busy || item.quantity <= 1}
              aria-label="Decrease quantity"
              className="rounded-l-full p-2 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:text-stone-400 dark:hover:bg-stone-700"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-10 text-center text-sm font-semibold text-stone-900 dark:text-stone-50">
              {busy ? <Spinner className="text-stone-400" /> : item.quantity}
            </span>
            <button
              type="button"
              onClick={() => change(item.quantity + 1)}
              disabled={busy || item.quantity >= ceiling}
              aria-label="Increase quantity"
              className="rounded-r-full p-2 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:text-stone-400 dark:hover:bg-stone-700"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="font-bold text-amber-700 dark:text-amber-500">
            {formatPrice(item.lineTotal, currencySymbol)}
          </p>
        </div>
      </div>
    </div>
  );
}
