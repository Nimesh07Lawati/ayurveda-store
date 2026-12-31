'use client';

/**
 * Add-to-cart control.
 *
 * Three states in one button, because a silent success is indistinguishable
 * from a broken button: idle → working (spinner) → added (tick, 2s), with
 * failures shown inline underneath rather than in a toast the visitor might
 * miss.
 *
 * Out-of-stock renders as a disabled button that says so, instead of hiding —
 * a missing button looks like a layout bug, a disabled one explains itself.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useCart } from '@/components/cart/CartProvider';
import { cn } from '@/lib/cn';

type Status = 'idle' | 'working' | 'added';

export function AddToCartButton({
  productId, inStock, quantity = 1, size = 'sm', fullWidth, label = 'Add to Cart', compact,
}: {
  productId: string;
  inStock: boolean;
  quantity?: number;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  label?: string;
  /** Icon-only, for dense grids. */
  compact?: boolean;
}) {
  const { addItem } = useCart();
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clearing the timer on unmount avoids setting state on a card that has
  // already been filtered out of the grid.
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!inStock) {
    return (
      <Button size={size} variant="secondary" fullWidth={fullWidth} disabled>
        Out of stock
      </Button>
    );
  }

  async function handleClick() {
    setStatus('working');
    setMessage(null);
    try {
      await addItem(productId, quantity);
      setStatus('added');
      timer.current = setTimeout(() => setStatus('idle'), 2000);
    } catch (error) {
      setStatus('idle');
      setMessage(error instanceof Error ? error.message : 'Could not add to cart.');
    }
  }

  return (
    <div className={cn(fullWidth && 'w-full')}>
      <Button
        size={size}
        fullWidth={fullWidth}
        onClick={handleClick}
        disabled={status === 'working'}
        aria-live="polite"
        className={cn(status === 'added' && 'bg-green-600 hover:bg-green-600 dark:bg-green-600')}
      >
        {status === 'working' && <Spinner />}
        {status === 'added' && <Check className="h-4 w-4" />}
        {status === 'idle' && compact && <ShoppingCart className="h-4 w-4" />}
        {status === 'added' ? 'Added' : status === 'working' ? 'Adding…' : compact ? '' : label}
      </Button>
      {message && (
        <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{message}</p>
      )}
    </div>
  );
}
