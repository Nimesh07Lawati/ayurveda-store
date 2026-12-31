'use client';

/**
 * Quantity stepper paired with an add-to-cart button.
 *
 * Kept together because the chosen quantity has to reach the button, and the
 * ceiling comes from real stock: a visitor cannot select 10 of something with
 * 3 left, which is the same rule the server enforces — checked here only so the
 * feedback is immediate, never instead of the server check.
 */
import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { AddToCartButton } from '@/components/product/AddToCartButton';

export function QuantityPicker({
  productId, inStock, maxQuantity,
}: {
  productId: string;
  inStock: boolean;
  /** null when inventory is not tracked, so there is no ceiling. */
  maxQuantity: number | null;
}) {
  const [quantity, setQuantity] = useState(1);
  const ceiling = maxQuantity === null ? 99 : Math.max(1, Math.min(maxQuantity, 99));

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex items-center rounded-full border border-stone-200 dark:border-stone-700">
        <button
          type="button"
          onClick={() => setQuantity((current) => Math.max(1, current - 1))}
          disabled={quantity <= 1 || !inStock}
          aria-label="Decrease quantity"
          className="rounded-l-full p-3 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:text-stone-400 dark:hover:bg-stone-800"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span
          className="min-w-12 text-center text-sm font-semibold text-stone-900 dark:text-stone-50"
          aria-live="polite"
        >
          {quantity}
        </span>
        <button
          type="button"
          onClick={() => setQuantity((current) => Math.min(ceiling, current + 1))}
          disabled={quantity >= ceiling || !inStock}
          aria-label="Increase quantity"
          className="rounded-r-full p-3 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:text-stone-400 dark:hover:bg-stone-800"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1">
        <AddToCartButton
          productId={productId}
          inStock={inStock}
          quantity={quantity}
          size="lg"
          fullWidth
          label="Add to Cart"
        />
      </div>
    </div>
  );
}
