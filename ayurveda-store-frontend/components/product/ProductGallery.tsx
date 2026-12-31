'use client';

/**
 * Product image gallery.
 *
 * Client-side only because selecting a thumbnail is interactive. Falls back to
 * a placeholder when a product has no images at all, so the layout does not
 * collapse.
 */
import { useState } from 'react';
import Image from 'next/image';
import { Package } from 'lucide-react';
import { resolveImageUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { ProductImage } from '@/lib/types';

export function ProductGallery({ images, productName }: { images: ProductImage[]; productName: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const resolved = images.map((image) => ({ ...image, url: resolveImageUrl(image.url) ?? '' }));
  const active = resolved[activeIndex] ?? resolved[0];

  if (!active) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-3xl bg-stone-100 dark:bg-stone-800">
        <Package className="h-16 w-16 text-stone-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-stone-100 dark:bg-stone-800">
        <Image
          src={active.url}
          alt={active.altText || productName}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
          priority
        />
      </div>

      {resolved.length > 1 && (
        <div className="grid grid-cols-5 gap-3">
          {resolved.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`View image ${index + 1} of ${resolved.length}`}
              aria-current={index === activeIndex}
              className={cn(
                'relative aspect-square overflow-hidden rounded-xl border-2 transition-colors',
                index === activeIndex
                  ? 'border-amber-600'
                  : 'border-transparent hover:border-stone-300 dark:hover:border-stone-600',
              )}
            >
              <Image src={image.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
