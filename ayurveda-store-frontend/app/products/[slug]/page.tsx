/**
 * Product detail.
 *
 * A page the original site did not have — product cards were `cursor-pointer`
 * divs that linked nowhere, so there was nowhere to show the ingredients,
 * dosage and reviews the database carries.
 *
 * Built in the established language: amber accents, rounded-2xl cards, the
 * same badges and star rating as the grid. The two-column split (gallery left,
 * buy box right) collapses to one column below `lg`.
 *
 * `generateMetadata` uses the product's own SEO fields so each page gets a real
 * title and description rather than the site default.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck, ChevronRight, FlaskConical, Leaf, MessageSquare, Package,
  RotateCcw, Shield, Truck,
} from 'lucide-react';
import { ProductGallery } from '@/components/product/ProductGallery';
import { QuantityPicker } from '@/components/product/QuantityPicker';
import { ReviewForm } from '@/components/product/ReviewForm';
import { ProductCard } from '@/components/product/ProductCard';
import { StarRating } from '@/components/ui/StarRating';
import { Badge } from '@/components/ui/Badge';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Prose } from '@/components/ui/Prose';
import { formatPrice, timeAgo, truncate } from '@/lib/format';
import { getProduct, getRelatedProducts, getSiteBootstrap } from '@/lib/queries';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Product not found' };

  return {
    title: product.metaTitle ?? product.name,
    description: product.metaDescription ?? truncate(product.shortDescription || product.description, 160),
    openGraph: {
      title: product.name,
      description: product.shortDescription,
      images: product.imageUrl ? [product.imageUrl] : undefined,
      type: 'website',
    },
  };
}

export default async function ProductDetailPage({ params }: { params: Params }) {
  const { slug } = await params;

  const [product, { settings }] = await Promise.all([getProduct(slug), getSiteBootstrap()]);
  if (!product) notFound();

  const related = await getRelatedProducts(slug);
  const currency = settings.currencySymbol ?? 'Rs.';

  const freeShippingThreshold = Number(settings.freeShippingThreshold ?? 0);
  const qualifiesForFreeShipping = freeShippingThreshold > 0 && product.price >= freeShippingThreshold;
  const lowStock = product.trackInventory && product.inStock && product.stockQuantity <= 5;

  const detailSections = [
    { title: 'Ingredients', body: product.ingredients, Icon: FlaskConical },
    { title: 'How to use', body: product.usageInstructions, Icon: Leaf },
    { title: 'Dosage', body: product.dosage, Icon: Package },
  ].filter((section): section is { title: string; body: string; Icon: typeof Leaf } =>
    Boolean(section.body?.trim()),
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Breadcrumb — orients the visitor and gives search engines structure. */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1 text-sm">
          <Link href="/" className="text-stone-500 hover:text-amber-700 dark:text-stone-400">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
          <Link href="/products" className="text-stone-500 hover:text-amber-700 dark:text-stone-400">Products</Link>
          {product.categoryName && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
              <Link
                href={`/products?category=${product.categorySlug}`}
                className="text-stone-500 hover:text-amber-700 dark:text-stone-400"
              >
                {product.categoryName}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
          <span className="font-medium text-stone-900 dark:text-stone-200">{product.name}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-2">
          <ProductGallery images={product.images} productName={product.name} />

          {/* ── Buy box ─────────────────────────────────────────────────── */}
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {product.categoryName && <Badge>{product.categoryName}</Badge>}
              {product.badge && <Badge tone="green">{product.badge}</Badge>}
              {product.onSale && product.discountPercent > 0 && (
                <Badge tone="red">{product.discountPercent}% off</Badge>
              )}
            </div>

            <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-4">
              <StarRating rating={product.ratingAverage} count={product.reviewCount} size="md" />
              {product.reviewCount > 0 && (
                <a href="#reviews" className="text-sm text-amber-700 hover:underline dark:text-amber-500">
                  Read {product.reviewCount} review{product.reviewCount === 1 ? '' : 's'}
                </a>
              )}
              <span className="text-sm text-stone-500 dark:text-stone-400">
                SKU <code className="font-mono text-xs">{product.sku}</code>
              </span>
            </div>

            <p className="mt-4 text-lg text-stone-600 dark:text-stone-400">{product.shortDescription}</p>

            <div className="mt-6 flex flex-wrap items-baseline gap-3">
              <span className="text-4xl font-bold text-amber-700 dark:text-amber-500">
                {formatPrice(product.price, currency)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <>
                  <span className="text-xl text-stone-400 line-through">
                    {formatPrice(product.compareAtPrice, currency)}
                  </span>
                  <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                    Save {formatPrice(product.compareAtPrice - product.price, currency)}
                  </span>
                </>
              )}
            </div>
            {product.unitLabel && product.unitLabel !== 'unit' && (
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">per {product.unitLabel}</p>
            )}

            <div className="mt-4">
              {!product.inStock ? (
                <p className="text-sm font-medium text-red-600 dark:text-red-400">
                  Out of stock — check back soon
                </p>
              ) : lowStock ? (
                <p className="text-sm font-medium text-amber-700 dark:text-amber-500">
                  Only {product.stockQuantity} left in stock
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-sm font-medium text-green-600 dark:text-green-400">
                  <BadgeCheck className="h-4 w-4" />
                  In stock, ready to ship
                </p>
              )}
            </div>

            <div className="mt-6">
              <QuantityPicker
                productId={product.id}
                inStock={product.inStock}
                maxQuantity={product.trackInventory && !product.allowBackorder ? product.stockQuantity : null}
              />
            </div>

            {/* Reassurance strip — real values from settings, not decoration. */}
            <div className="mt-6 grid gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-800 sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                <div>
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {qualifiesForFreeShipping ? 'Free delivery' : 'Fast delivery'}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {qualifiesForFreeShipping
                      ? 'This order ships free'
                      : freeShippingThreshold > 0
                        ? `Free above ${formatPrice(freeShippingThreshold, currency)}`
                        : '1-5 working days'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                <div>
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">Lab tested</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">Every batch screened</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-500" />
                <div>
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">7-day returns</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    <Link href="/returns" className="hover:underline">See policy</Link>
                  </p>
                </div>
              </div>
            </div>

            {product.benefits.length > 0 && (
              <div className="mt-6">
                <h2 className="mb-3 font-semibold text-stone-900 dark:text-stone-50">Key benefits</h2>
                <ul className="space-y-2">
                  {product.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2 text-sm text-stone-600 dark:text-stone-400">
                      <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* ── Description and detail ────────────────────────────────────── */}
        <div className="mt-16 grid gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="mb-4 text-2xl font-bold text-stone-900 dark:text-stone-50">About this product</h2>
            <Prose html={`<p>${product.description.replace(/\n\n/g, '</p><p>')}</p>`} />
          </div>

          {detailSections.length > 0 && (
            <div className="space-y-4">
              {detailSections.map(({ title, body, Icon }) => (
                <div key={title} className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-800">
                  <h3 className="mb-2 flex items-center gap-2 font-semibold text-stone-900 dark:text-stone-50">
                    <Icon className="h-4 w-4 text-amber-700 dark:text-amber-500" />
                    {title}
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">{body}</p>
                </div>
              ))}
              {product.weightGrams && (
                <p className="px-5 text-xs text-stone-500 dark:text-stone-400">
                  Net weight: {product.weightGrams} g
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Reviews ───────────────────────────────────────────────────── */}
        <section id="reviews" className="mt-16 scroll-mt-32">
          <SectionHeading
            title="Customer reviews"
            subtitle={
              product.reviewCount > 0
                ? `${product.reviewCount} verified review${product.reviewCount === 1 ? '' : 's'}, averaging ${product.ratingAverage.toFixed(1)} out of 5`
                : 'Be the first to review this product'
            }
            align="left"
            className="mb-8"
          />

          <div className="grid gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {product.reviews.length > 0 ? (
                product.reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          {review.authorName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                            {review.authorName}
                          </p>
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            {timeAgo(review.createdAt)}
                          </p>
                        </div>
                      </div>
                      {review.isVerifiedPurchase && (
                        <Badge tone="green">
                          <BadgeCheck className="h-3 w-3" />
                          Verified purchase
                        </Badge>
                      )}
                    </div>

                    <StarRating rating={review.rating} size="sm" showValue={false} className="mb-2" />
                    {review.title && (
                      <h3 className="mb-1 font-semibold text-stone-900 dark:text-stone-50">{review.title}</h3>
                    )}
                    <p className="text-stone-600 dark:text-stone-400">{review.body}</p>

                    {review.adminReply && (
                      <div className="mt-4 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4 dark:bg-stone-900/50">
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
                          <MessageSquare className="h-3.5 w-3.5" />
                          Reply from {settings.storeName ?? 'the store'}
                        </p>
                        <p className="text-sm text-stone-600 dark:text-stone-400">{review.adminReply}</p>
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <p className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-stone-500 dark:border-stone-700 dark:text-stone-400">
                  No reviews yet. Share your experience below.
                </p>
              )}
            </div>

            <div className="space-y-6">
              {product.reviewCount > 0 && (
                <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
                  <h3 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Rating breakdown</h3>
                  <div className="space-y-2">
                    {product.ratingBreakdown.map(({ stars, count }) => {
                      const percent = product.reviewCount > 0 ? (count / product.reviewCount) * 100 : 0;
                      return (
                        <div key={stars} className="flex items-center gap-2 text-sm">
                          <span className="w-8 text-stone-600 dark:text-stone-400">{stars}★</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
                            <div className="h-full rounded-full bg-amber-500" style={{ width: `${percent}%` }} />
                          </div>
                          <span className="w-6 text-right text-xs text-stone-500 dark:text-stone-400">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <ReviewForm productSlug={product.slug} />
            </div>
          </div>
        </section>

        {/* ── Related ───────────────────────────────────────────────────── */}
        {related.length > 0 && (
          <section className="mt-20">
            <SectionHeading title="You may also like" align="left" className="mb-8" />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} currencySymbol={currency} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
