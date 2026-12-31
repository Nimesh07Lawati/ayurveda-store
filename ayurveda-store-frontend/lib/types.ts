/**
 * Shapes returned by the AyurVeda Store API.
 *
 * Hand-written rather than generated: the API is stable and small enough that
 * a codegen step would cost more than it saves, and writing them by hand keeps
 * the optionality honest — `?` here means the field is genuinely absent
 * sometimes, not that a generator could not decide.
 *
 * Everything is camelCase; the backend converts from its snake_case columns at
 * the response boundary.
 */

/** Every API response shares this envelope. */
export type ApiEnvelope<T> =
  | { success: true; data: T; meta?: ApiMeta }
  | { success: false; error: ApiError };

export interface ApiError {
  code: string;
  message: string;
  /** Present on 422 responses — one entry per offending field. */
  details?: Array<{ field: string; message: string; code?: string }>;
}

export interface ApiMeta {
  pagination?: Pagination;
  sort?: string;
  appliedFilters?: Record<string, unknown>;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// ─────────────────────────────── catalogue ──────────────────────────────────

export interface ProductSummary {
  id: string;
  slug: string;
  sku: string;
  name: string;
  shortDescription: string;
  price: number;
  compareAtPrice: number | null;
  badge: string | null;
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  ratingAverage: number;
  reviewCount: number;
  unitsSold: number;
  isActive: boolean;
  isFeatured: boolean;
  unitLabel: string;
  categoryName: string | null;
  categorySlug: string | null;
  imageUrl: string | null;
  createdAt: string;
  /** Derived server-side so every client agrees on them. */
  inStock: boolean;
  onSale: boolean;
  discountPercent: number;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string;
  isVerifiedPurchase: boolean;
  helpfulCount: number;
  adminReply: string | null;
  adminRepliedAt: string | null;
  createdAt: string;
}

export interface Product extends ProductSummary {
  description: string;
  benefits: string[];
  ingredients: string | null;
  usageInstructions: string | null;
  dosage: string | null;
  weightGrams: number | null;
  metaTitle: string | null;
  metaDescription: string | null;
  images: ProductImage[];
  reviews: Review[];
  ratingBreakdown: Array<{ stars: number; count: number }>;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  icon: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
  children?: Category[];
}

export interface CatalogFacets {
  priceRange: { minPrice: number; maxPrice: number };
  categories: Array<{ id: string; slug: string; name: string; productCount: number }>;
}

// ───────────────────────────────── cart ─────────────────────────────────────

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  unitLabel: string;
  quantity: number;
  lineTotal: number;
  availableStock: number | null;
  exceedsStock: boolean;
  isActive: boolean;
}

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
  taxPercent: number;
  freeShippingApplied: boolean;
  freeShippingThreshold: number;
  amountToFreeShipping: number;
}

export interface Cart {
  id: string | null;
  items: CartItem[];
  itemCount: number;
  distinctItemCount?: number;
  totals: CartTotals;
  coupon: { code: string; description: string | null; discountType: string; discountValue: number } | null;
  couponError?: string | null;
  /** Human-readable blockers, e.g. "Only 2 of X left in stock." */
  issues: string[];
  canCheckout?: boolean;
}

// ──────────────────────────────── orders ────────────────────────────────────

export type OrderStatus =
  | 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export interface OrderItem {
  id: string;
  productId: string | null;
  productName: string;
  productSlug: string;
  productSku: string;
  productImage: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingCity: string;
  shippingState: string | null;
  shippingPostalCode: string | null;
  shippingCountry: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
  couponCode: string | null;
  customerNote: string | null;
  trackingNumber: string | null;
  placedAt: string;
  itemCount?: number;
  items: OrderItem[];
  history?: Array<{ toStatus: OrderStatus; note: string | null; createdAt: string }>;
}

export interface CheckoutInput {
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
  paymentMethod: 'cod' | 'esewa' | 'khalti' | 'card' | 'bank_transfer';
  note?: string;
}

// ──────────────────────────────── content ───────────────────────────────────

/**
 * Site settings, keyed by the CMS setting key.
 *
 * Typed loosely on purpose: an admin can add a setting in the CMS without a
 * frontend deploy, so the index signature has to stay open. The named fields
 * are the ones this UI actually reads.
 */
export interface SiteSettings {
  storeName?: string;
  storeTagline?: string;
  storeDescription?: string;
  storeLogoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  contactHours?: string;
  supportEmail?: string;
  socialFacebook?: string;
  socialInstagram?: string;
  socialYoutube?: string;
  socialWhatsapp?: string;
  currencySymbol?: string;
  freeShippingThreshold?: number;
  shippingFlatRate?: number;
  taxPercent?: number;
  codEnabled?: boolean;
  announcementEnabled?: boolean;
  announcementText?: string;
  announcementLink?: string;
  [key: string]: unknown;
}

export interface NavItem {
  id: string;
  location: string;
  label: string;
  url: string;
  parentId: string | null;
  sortOrder: number;
  opensNewTab: boolean;
}

export type Navigation = Partial<Record<
  'header' | 'footerQuickLinks' | 'footerSupport' | 'footerLegal',
  NavItem[]
>>;

/** Content blocks come back as `{ blockKey: value }` with value shapes per type. */
export type ContentBlocks = Record<string, unknown>;

export interface SiteBootstrap {
  settings: SiteSettings;
  navigation: Navigation;
  blocks: ContentBlocks;
  categories: Array<{ slug: string; name: string; icon: string | null }>;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  heroImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorRole: string | null;
  avatarUrl: string | null;
  quote: string;
  rating: number;
}

// ───────────────────────────────── blog ─────────────────────────────────────

export interface BlogPostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  authorName: string;
  tags: string[];
  status: string;
  isFeatured: boolean;
  readMinutes: number;
  viewCount: number;
  publishedAt: string | null;
  categoryName: string | null;
  categorySlug: string | null;
}

export interface BlogPost extends BlogPostSummary {
  body: string;
  metaTitle: string | null;
  metaDescription: string | null;
  related: BlogPostSummary[];
}

export interface BlogCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  postCount: number;
}

// ───────────────────────────────── auth ─────────────────────────────────────

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: 'customer' | 'staff' | 'admin';
  avatarUrl: string | null;
}

// ─────────────────────── content-block value shapes ─────────────────────────
// Blocks of type `list` / `json` carry structured values. These describe the
// ones the storefront renders, so a template can destructure them safely.

export interface FeatureCard {
  icon: string;
  title: string;
  description: string;
}

export interface StatItem {
  value: string;
  label: string;
}

export interface CtaBlock {
  label: string;
  href: string;
}

export interface ValueItem {
  icon: string;
  title: string;
  description: string;
}
