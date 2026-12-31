/**
 * Server-side data access.
 *
 * Every read a server component performs goes through a named function here,
 * so caching policy lives in one place instead of being scattered across
 * `fetch` calls with ad-hoc `revalidate` values.
 *
 * Revalidation windows reflect how often each thing actually changes and how
 * bad staleness would be:
 *
 *   60s   content, navigation, settings  — an admin edit should appear within
 *                                          a minute (the CMS also clears its
 *                                          own cache, so this is the ceiling)
 *   30s   product listings and detail     — stock and price move with orders
 *   300s  blog posts and CMS pages        — long-form copy, rarely urgent
 *
 * Catalogue and content reads use `apiFetchSafe`, so an API blip renders a
 * degraded page rather than an error screen.
 *
 * Each read is also tagged, so the CMS can purge exactly the affected caches
 * through /api/revalidate the moment an admin saves — the time windows above
 * are only a backstop for anything that misses that webhook.
 */
import { apiFetch, apiFetchSafe, apiFetchWithMeta } from './api';
import type {
  BlogCategory, BlogPost, BlogPostSummary, CatalogFacets, Category, CmsPage,
  Faq, Pagination, Product, ProductSummary, SiteBootstrap, Testimonial,
} from './types';

/** Cache tags, matched by app/api/revalidate/route.ts. */
const TAG_CONTENT = 'content';
const TAG_CATALOGUE = 'catalogue';
const TAG_BLOG = 'blog';

const CONTENT_TTL = 60;
const CATALOGUE_TTL = 30;
const LONGFORM_TTL = 300;

/** Fallback chrome, used when the API is unreachable at render time. */
const BOOTSTRAP_FALLBACK: SiteBootstrap = {
  settings: {
    storeName: 'AyurVeda',
    storeTagline: 'Ancient Wisdom for Modern Wellness',
    currencySymbol: 'Rs.',
  },
  navigation: {
    header: [
      { id: 'h1', location: 'header', label: 'Home', url: '/', parentId: null, sortOrder: 1, opensNewTab: false },
      { id: 'h2', location: 'header', label: 'Products', url: '/products', parentId: null, sortOrder: 2, opensNewTab: false },
      { id: 'h3', location: 'header', label: 'About', url: '/about', parentId: null, sortOrder: 3, opensNewTab: false },
      { id: 'h4', location: 'header', label: 'Blog', url: '/blog', parentId: null, sortOrder: 4, opensNewTab: false },
      { id: 'h5', location: 'header', label: 'Contact', url: '/contact', parentId: null, sortOrder: 5, opensNewTab: false },
    ],
  },
  blocks: {},
  categories: [],
};

// ──────────────────────────────── content ───────────────────────────────────

/** Header, footer, settings and categories — one call for the shared chrome. */
export function getSiteBootstrap(): Promise<SiteBootstrap> {
  return apiFetchSafe<SiteBootstrap>(
    '/content/bootstrap',
    { next: { revalidate: CONTENT_TTL, tags: [TAG_CONTENT] } },
    BOOTSTRAP_FALLBACK,
  );
}

/** Content blocks for one storefront page ('home', 'about', 'global'). */
export function getPageBlocks(page: string) {
  return apiFetchSafe<Record<string, unknown>>(
    `/content/blocks/${page}`,
    { next: { revalidate: CONTENT_TTL, tags: [TAG_CONTENT] } },
    {},
  );
}

/** A CMS page by slug. Returns null for 404 so the route can call notFound(). */
export async function getCmsPage(slug: string): Promise<CmsPage | null> {
  try {
    return await apiFetch<CmsPage>(`/content/pages/${slug}`, { next: { revalidate: LONGFORM_TTL, tags: [TAG_CONTENT] } });
  } catch {
    return null;
  }
}

export function getFaqs() {
  return apiFetchSafe<Faq[]>('/content/faqs', { next: { revalidate: CONTENT_TTL, tags: [TAG_CONTENT] } }, []);
}

export function getTestimonials() {
  return apiFetchSafe<Testimonial[]>('/content/testimonials', { next: { revalidate: CONTENT_TTL, tags: [TAG_CONTENT] } }, []);
}

// ─────────────────────────────── catalogue ──────────────────────────────────

export interface ProductQuery {
  page?: number;
  limit?: number;
  sort?: string;
  search?: string;
  category?: string;
  categories?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  onSale?: boolean;
  featured?: boolean;
}

/** Paginated product listing. Returns an empty page if the API is down. */
export async function getProducts(
  query: ProductQuery = {},
): Promise<{ products: ProductSummary[]; pagination: Pagination }> {
  const emptyPagination: Pagination = {
    page: 1, limit: query.limit ?? 12, total: 0, totalPages: 0,
    hasNextPage: false, hasPrevPage: false,
  };

  try {
    const { data, meta } = await apiFetchWithMeta<ProductSummary[]>('/products', {
      query: query as Record<string, string | number | boolean | undefined>,
      next: { revalidate: CATALOGUE_TTL, tags: [TAG_CATALOGUE] },
    });
    return { products: data, pagination: meta.pagination ?? emptyPagination };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[api] product listing failed:', (error as Error).message);
    }
    return { products: [], pagination: emptyPagination };
  }
}

export function getFeaturedProducts() {
  return apiFetchSafe<ProductSummary[]>('/products/featured', { next: { revalidate: CATALOGUE_TTL, tags: [TAG_CATALOGUE] } }, []);
}

/** Product detail. Returns null on 404 so the route can call notFound(). */
export async function getProduct(slug: string): Promise<Product | null> {
  try {
    return await apiFetch<Product>(`/products/${slug}`, { next: { revalidate: CATALOGUE_TTL, tags: [TAG_CATALOGUE] } });
  } catch {
    return null;
  }
}

export function getRelatedProducts(slug: string) {
  return apiFetchSafe<ProductSummary[]>(
    `/products/${slug}/related`,
    { next: { revalidate: CATALOGUE_TTL, tags: [TAG_CATALOGUE] } },
    [],
  );
}

export function getCatalogFacets() {
  return apiFetchSafe<CatalogFacets>(
    '/products/facets',
    { next: { revalidate: CONTENT_TTL, tags: [TAG_CATALOGUE] } },
    { priceRange: { minPrice: 0, maxPrice: 5000 }, categories: [] },
  );
}

export async function getCategories(): Promise<Category[]> {
  const data = await apiFetchSafe<{ categories: Category[]; tree: Category[] }>(
    '/categories',
    { next: { revalidate: CONTENT_TTL, tags: [TAG_CATALOGUE] } },
    { categories: [], tree: [] },
  );
  return data.categories;
}

// ───────────────────────────────── blog ─────────────────────────────────────

export interface BlogQuery {
  page?: number;
  limit?: number;
  category?: string;
  tag?: string;
  search?: string;
  featured?: boolean;
}

export async function getBlogPosts(
  query: BlogQuery = {},
): Promise<{ posts: BlogPostSummary[]; pagination: Pagination }> {
  const emptyPagination: Pagination = {
    page: 1, limit: query.limit ?? 9, total: 0, totalPages: 0,
    hasNextPage: false, hasPrevPage: false,
  };

  try {
    const { data, meta } = await apiFetchWithMeta<BlogPostSummary[]>('/blog', {
      query: query as Record<string, string | number | boolean | undefined>,
      next: { revalidate: LONGFORM_TTL, tags: [TAG_BLOG] },
    });
    return { posts: data, pagination: meta.pagination ?? emptyPagination };
  } catch {
    return { posts: [], pagination: emptyPagination };
  }
}

export async function getBlogPost(slug: string): Promise<BlogPost | null> {
  try {
    return await apiFetch<BlogPost>(`/blog/${slug}`, { next: { revalidate: LONGFORM_TTL, tags: [TAG_BLOG] } });
  } catch {
    return null;
  }
}

export function getBlogCategories() {
  return apiFetchSafe<BlogCategory[]>('/blog/categories', { next: { revalidate: LONGFORM_TTL, tags: [TAG_BLOG] } }, []);
}

export function getBlogTags() {
  return apiFetchSafe<Array<{ tag: string; postCount: number }>>(
    '/blog/tags',
    { next: { revalidate: LONGFORM_TTL, tags: [TAG_BLOG] } },
    [],
  );
}
