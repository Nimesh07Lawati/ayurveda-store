/**
 * Product input contracts.
 *
 * `productQuerySchema` is the storefront filter bar expressed as a schema —
 * every parameter is coerced from its string form and bounded, so the service
 * layer can trust the values it receives.
 */
import { z } from 'zod';

/** Checkbox/flag parameters arrive as "true"/"1"; normalise them. */
const booleanParam = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1')
  .optional();

/** `?categories=a,b,c` or repeated `?categories=a&categories=b`. */
const csvArray = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => (Array.isArray(value) ? value : value.split(',')).map((v) => v.trim()).filter(Boolean))
  .optional();

export const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  sort: z
    .enum(['featured', 'newest', 'oldest', 'price_asc', 'price_desc', 'rating', 'popular', 'name_asc', 'name_desc'])
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().max(120).optional(),
  categories: csvArray,
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  featured: booleanParam,
  inStock: booleanParam,
  onSale: booleanParam,
})
  // A reversed price range yields zero rows with a confusing empty state;
  // reject it with a clear message instead.
  .refine(
    (value) => value.minPrice === undefined || value.maxPrice === undefined || value.minPrice <= value.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice', path: ['minPrice'] },
  );

const imageSchema = z.object({
  url: z.string().trim().min(1, 'Image URL is required').max(500),
  altText: z.string().trim().max(200).default(''),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isPrimary: z.coerce.boolean().default(false),
});

/** Shared shape for create and update; create makes the essentials required. */
const productBase = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(200),
  slug: z.string().trim().max(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens').optional(),
  sku: z.string().trim().min(1, 'SKU is required').max(60),
  shortDescription: z.string().trim().max(400).default(''),
  description: z.string().trim().max(20000).default(''),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(99999999),
  compareAtPrice: z.coerce.number().min(0).max(99999999).nullish(),
  costPrice: z.coerce.number().min(0).max(99999999).nullish(),
  categoryId: z.string().uuid('Select a valid category').nullish(),
  stockQuantity: z.coerce.number().int().min(0).max(1000000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(100000).default(5),
  trackInventory: z.coerce.boolean().default(true),
  allowBackorder: z.coerce.boolean().default(false),
  benefits: z.array(z.string().trim().max(200)).max(20).default([]),
  ingredients: z.string().trim().max(4000).nullish(),
  usageInstructions: z.string().trim().max(4000).nullish(),
  dosage: z.string().trim().max(500).nullish(),
  weightGrams: z.coerce.number().int().min(0).max(1000000).nullish(),
  unitLabel: z.string().trim().max(40).default('unit'),
  badge: z.string().trim().max(40).nullish(),
  isActive: z.coerce.boolean().default(true),
  isFeatured: z.coerce.boolean().default(false),
  metaTitle: z.string().trim().max(200).nullish(),
  metaDescription: z.string().trim().max(400).nullish(),
  images: z.array(imageSchema).max(10).optional(),
};

export const createProductSchema = z
  .object(productBase)
  .refine(
    (value) => value.compareAtPrice == null || value.compareAtPrice >= value.price,
    { message: 'Compare-at price must be greater than or equal to the price', path: ['compareAtPrice'] },
  );

/** Update: every field optional, but the same cross-field rule still applies. */
export const updateProductSchema = z
  .object(
    Object.fromEntries(
      Object.entries(productBase).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine(
    (value) =>
      value.compareAtPrice == null || value.price === undefined || value.compareAtPrice >= value.price,
    { message: 'Compare-at price must be greater than or equal to the price', path: ['compareAtPrice'] },
  );

export const slugOrIdParam = z.object({
  identifier: z.string().trim().min(1).max(200),
});

export const uuidParam = z.object({ id: z.string().uuid('Invalid id') });

export default { productQuerySchema, createProductSchema, updateProductSchema, slugOrIdParam, uuidParam };
