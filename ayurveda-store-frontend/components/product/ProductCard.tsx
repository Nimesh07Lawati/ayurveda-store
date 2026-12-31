/**
 * Product card.
 *
 * Keeps the original card exactly: rounded-2xl, image zoom on group-hover,
 * category chip + rating row, clamped description, amber price, pill button.
 *
 * Four things changed, all because the data is now real:
 *
 *  1. The whole card links to the product page — the original was a
 *     `cursor-pointer` div that went nowhere.
 *  2. The "New"/discount badges come from API fields (`badge`,
 *     `discountPercent`) instead of hard-coded flags, and no longer collide
 *     with the wishlist button in the same corner.
 *  3. The hard-coded "Authentic / 100% Natural" row is replaced by real stock
 *     state, which a shopper can act on.
 *  4. The price uses the CMS currency symbol rather than a literal ₹.
 */
import Image from 'next/image';
import Link from 'next/link';
import { Package } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { StarRating } from '@/components/ui/StarRating';
import { AddToCartButton } from '@/components/product/AddToCartButton';
import { WishlistButton } from '@/components/product/WishlistButton';
import { resolveImageUrl } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import type { ProductSummary } from '@/lib/types';

export function ProductCard({
  product, currencySymbol,
}: {
  product: ProductSummary;
  currencySymbol?: string;
}) {
  const image = resolveImageUrl(product.imageUrl);
  const lowStock =
    product.trackInventory && product.inStock && product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:shadow-xl dark:bg-stone-800">
      <Link href={`/products/${product.slug}`} className="relative block h-48 overflow-hidden">
        {image ? (
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-300 group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-stone-100 dark:bg-stone-700">
            <Package className="h-10 w-10 text-stone-400" />
          </div>
        )}

        {/* Badges sit on the left so they never overlap the wishlist heart. */}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {product.badge && <Badge tone="solid-green">{product.badge}</Badge>}
          {product.onSale && product.discountPercent > 0 && (
            <Badge tone="solid-red">{product.discountPercent}% OFF</Badge>
          )}
          {!product.inStock && <Badge tone="neutral">Out of stock</Badge>}
        </div>

        <div className="absolute right-3 top-3">
          <WishlistButton productId={product.id} productName={product.name} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          {product.categoryName ? (
            <Link href={`/products?category=${product.categorySlug}`}>
              <Badge className="px-2 py-0.5">{product.categoryName}</Badge>
            </Link>
          ) : (
            <span />
          )}
          <StarRating rating={product.ratingAverage} count={product.reviewCount} size="xs" />
        </div>

        <h3 className="mb-1 font-semibold text-stone-900 dark:text-stone-50">
          <Link href={`/products/${product.slug}`} className="hover:text-amber-700 dark:hover:text-amber-500">
            {product.name}
          </Link>
        </h3>

        <p className="mb-3 line-clamp-2 text-sm text-stone-600 dark:text-stone-400">
          {product.shortDescription}
        </p>

        {/* Pushes the price row to the bottom so cards in a row align. */}
        <div className="mt-auto">
          <div className="mb-3 flex items-center gap-2 text-xs">
            {lowStock ? (
              <span className="font-medium text-amber-700 dark:text-amber-500">
                Only {product.stockQuantity} left
              </span>
            ) : product.inStock ? (
              <span className="text-green-600 dark:text-green-400">In stock</span>
            ) : (
              <span className="text-stone-500">Currently unavailable</span>
            )}
            {product.unitLabel && product.unitLabel !== 'unit' && (
              <span className="text-stone-400 dark:text-stone-500">· {product.unitLabel}</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-lg font-bold text-amber-700 dark:text-amber-500">
                {formatPrice(product.price, currencySymbol)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="ml-2 text-sm text-stone-400 line-through">
                  {formatPrice(product.compareAtPrice, currencySymbol)}
                </span>
              )}
            </div>
            <AddToCartButton productId={product.id} inStock={product.inStock} />
          </div>
        </div>
      </div>
    </div>
  );
}
