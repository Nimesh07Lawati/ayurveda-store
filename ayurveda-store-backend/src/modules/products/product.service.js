/**
 * Product catalogue reads and writes.
 *
 * The listing query is built dynamically because the storefront's filter bar
 * combines category, price range, rating, stock, search and sort in any
 * combination. Two rules keep that safe and fast:
 *
 *   1. Every *value* goes through a bound parameter ($1, $2, ...). Only
 *      fixed SQL fragments are ever concatenated.
 *   2. The sort key is resolved through an allow-list (SORT_OPTIONS), never
 *      interpolated from the query string.
 *
 * Search uses the generated `search_document` tsvector first and falls back to
 * trigram similarity, so "ashwaganda" still finds "Ashwagandha Capsules".
 */
import { query, queryOne, queryMany, withTransaction } from '../../config/db.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import { uniqueSlug } from '../../utils/slug.js';
import { parsePagination, buildPaginationMeta, resolveSort } from '../../utils/pagination.js';

/** Allow-listed ORDER BY fragments, keyed by the API's `sort` parameter. */
const SORT_OPTIONS = {
  featured: 'p.is_featured DESC, p.created_at DESC',
  newest: 'p.created_at DESC',
  oldest: 'p.created_at ASC',
  price_asc: 'p.price ASC, p.name ASC',
  price_desc: 'p.price DESC, p.name ASC',
  rating: 'p.rating_average DESC, p.review_count DESC',
  popular: 'p.units_sold DESC, p.view_count DESC',
  name_asc: 'p.name ASC',
  name_desc: 'p.name DESC',
};

/** Columns returned for a card in a product grid. */
const LIST_COLUMNS = `
  p.id, p.slug, p.sku, p.name, p.short_description,
  p.price, p.compare_at_price, p.badge,
  p.stock_quantity, p.track_inventory, p.allow_backorder,
  p.rating_average, p.review_count, p.units_sold,
  p.is_active, p.is_featured, p.unit_label, p.created_at,
  c.name AS category_name,
  c.slug AS category_slug,
  COALESCE(
    (SELECT url FROM product_images WHERE product_id = p.id AND is_primary LIMIT 1),
    (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1)
  ) AS image_url
`;

/**
 * Translate filter parameters into a WHERE clause plus bound values.
 *
 * @param {object} filters
 * @param {boolean} includeInactive  Admin listings see unpublished products.
 * @returns {{ where: string, params: unknown[], relevanceExpression: string|null }}
 */
function buildFilters(filters, includeInactive) {
  const conditions = [];
  const params = [];
  let relevanceExpression = null;

  const bind = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (!includeInactive) conditions.push('p.is_active');

  if (filters.category) {
    // Accept a slug or a UUID so the frontend can link either way.
    conditions.push(`(c.slug = ${bind(filters.category)} OR p.category_id::text = $${params.length})`);
  }

  if (filters.categories?.length) {
    conditions.push(`c.slug = ANY(${bind(filters.categories)})`);
  }

  if (filters.minPrice !== undefined) conditions.push(`p.price >= ${bind(filters.minPrice)}`);
  if (filters.maxPrice !== undefined) conditions.push(`p.price <= ${bind(filters.maxPrice)}`);
  if (filters.minRating !== undefined) conditions.push(`p.rating_average >= ${bind(filters.minRating)}`);

  if (filters.featured === true) conditions.push('p.is_featured');
  if (filters.inStock === true) {
    conditions.push('(NOT p.track_inventory OR p.allow_backorder OR p.stock_quantity > 0)');
  }
  if (filters.onSale === true) {
    conditions.push('p.compare_at_price IS NOT NULL AND p.compare_at_price > p.price');
  }
  if (filters.lowStock === true) {
    conditions.push('p.track_inventory AND p.stock_quantity <= p.low_stock_threshold');
  }
  if (filters.isActive !== undefined) conditions.push(`p.is_active = ${bind(filters.isActive)}`);

  if (filters.search) {
    const term = bind(filters.search);
    // websearch_to_tsquery accepts human phrasing ("tulsi -oil") without
    // throwing on punctuation the way to_tsquery would.
    conditions.push(`(
      p.search_document @@ websearch_to_tsquery('english', ${term})
      OR p.name ILIKE '%' || ${term} || '%'
      OR similarity(p.name, ${term}) > 0.25
    )`);
    relevanceExpression = `
      ts_rank(p.search_document, websearch_to_tsquery('english', ${term})) * 2
      + similarity(p.name, ${term})
    `;
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
    relevanceExpression,
  };
}

/**
 * Paginated product listing.
 *
 * @param {object} options  Raw query params (already validated by Zod).
 * @param {{ includeInactive?: boolean }} [context]
 */
export async function listProducts(options = {}, { includeInactive = false } = {}) {
  const pagination = parsePagination(options, options.limit ? Number(options.limit) : 12);
  const { where, params, relevanceExpression } = buildFilters(options, includeInactive);

  // When searching, relevance beats any explicit sort unless one was asked for.
  const explicitSort = options.sort && SORT_OPTIONS[options.sort];
  const orderBy =
    relevanceExpression && !explicitSort
      ? `${relevanceExpression} DESC, p.rating_average DESC`
      : resolveSort(options.sort, SORT_OPTIONS, 'featured');

  const countRow = await queryOne(
    `SELECT COUNT(*)::int AS total
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${where}`,
    params,
  );

  const rows = await queryMany(
    `SELECT ${LIST_COLUMNS}
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${where}
      ORDER BY ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, pagination.offset],
  );

  return {
    products: rows.map(presentListItem),
    meta: {
      ...buildPaginationMeta(pagination, countRow.total),
      sort: explicitSort ? options.sort : relevanceExpression ? 'relevance' : 'featured',
      appliedFilters: Object.fromEntries(
        Object.entries(options).filter(
          ([key, value]) => value !== undefined && !['page', 'limit', 'sort'].includes(key),
        ),
      ),
    },
  };
}

/** Derived fields the product card needs, computed once here. */
function presentListItem(row) {
  const inStock = !row.track_inventory || row.allow_backorder || row.stock_quantity > 0;
  const onSale = row.compare_at_price !== null && Number(row.compare_at_price) > Number(row.price);

  return {
    ...row,
    in_stock: inStock,
    on_sale: onSale,
    discount_percent: onSale
      ? Math.round(((Number(row.compare_at_price) - Number(row.price)) / Number(row.compare_at_price)) * 100)
      : 0,
  };
}

/**
 * Full product detail by slug or id, including images and approved reviews.
 *
 * @param {string} identifier  slug or UUID
 */
export async function getProduct(identifier, { includeInactive = false } = {}) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

  const product = await queryOne(
    `SELECT p.*,
            c.name AS category_name,
            c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
      WHERE ${isUuid ? 'p.id = $1' : 'p.slug = $1'}
        ${includeInactive ? '' : 'AND p.is_active'}`,
    [identifier],
  );

  if (!product) throw new NotFoundError('Product');

  const [images, reviews, ratingBreakdown] = await Promise.all([
    queryMany(
      'SELECT id, url, alt_text, sort_order, is_primary FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order',
      [product.id],
    ),
    queryMany(
      `SELECT id, author_name, rating, title, body, is_verified_purchase, helpful_count,
              admin_reply, admin_replied_at, created_at
         FROM reviews
        WHERE product_id = $1 AND is_approved
        ORDER BY created_at DESC
        LIMIT 20`,
      [product.id],
    ),
    queryMany(
      `SELECT rating, COUNT(*)::int AS count
         FROM reviews WHERE product_id = $1 AND is_approved
        GROUP BY rating ORDER BY rating DESC`,
      [product.id],
    ),
  ]);

  // search_document is a large internal tsvector; never ship it to a client.
  delete product.search_document;

  return {
    ...presentListItem({ ...product, image_url: images.find((i) => i.is_primary)?.url ?? images[0]?.url ?? null }),
    images,
    reviews,
    rating_breakdown: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: ratingBreakdown.find((row) => row.rating === stars)?.count ?? 0,
    })),
  };
}

/** Products in the same category, excluding the one being viewed. */
export async function getRelatedProducts(productId, limit = 4) {
  return queryMany(
    `SELECT ${LIST_COLUMNS}
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.is_active
        AND p.id <> $1
        AND p.category_id = (SELECT category_id FROM products WHERE id = $1)
      ORDER BY p.rating_average DESC, p.units_sold DESC
      LIMIT $2`,
    [productId, limit],
  ).then((rows) => rows.map(presentListItem));
}

/** Fire-and-forget view counter; a failure here must not break the page. */
export async function incrementViewCount(productId) {
  await query('UPDATE products SET view_count = view_count + 1 WHERE id = $1', [productId]).catch(() => {});
}

/** Min/max price and category facets, so the filter UI can render real bounds. */
export async function getCatalogFacets() {
  const [priceRange, categories] = await Promise.all([
    queryOne(
      `SELECT COALESCE(MIN(price), 0) AS min_price,
              COALESCE(MAX(price), 0) AS max_price
         FROM products WHERE is_active`,
    ),
    queryMany(
      `SELECT c.id, c.slug, c.name, COUNT(p.id)::int AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id AND p.is_active
        WHERE c.is_active
        GROUP BY c.id, c.slug, c.name
        ORDER BY c.sort_order, c.name`,
    ),
  ]);

  return { price_range: priceRange, categories };
}

// ───────────────────────────── admin writes ──────────────────────────────────

/** Column list used by create/update, mapping API field -> DB column. */
const WRITABLE_COLUMNS = {
  name: 'name',
  sku: 'sku',
  shortDescription: 'short_description',
  description: 'description',
  price: 'price',
  compareAtPrice: 'compare_at_price',
  costPrice: 'cost_price',
  categoryId: 'category_id',
  stockQuantity: 'stock_quantity',
  lowStockThreshold: 'low_stock_threshold',
  trackInventory: 'track_inventory',
  allowBackorder: 'allow_backorder',
  benefits: 'benefits',
  ingredients: 'ingredients',
  usageInstructions: 'usage_instructions',
  dosage: 'dosage',
  weightGrams: 'weight_grams',
  unitLabel: 'unit_label',
  badge: 'badge',
  isActive: 'is_active',
  isFeatured: 'is_featured',
  metaTitle: 'meta_title',
  metaDescription: 'meta_description',
};

export async function createProduct(input) {
  const slug = await uniqueSlug('products', input.slug || input.name);

  const columns = ['slug'];
  const values = [slug];

  for (const [field, column] of Object.entries(WRITABLE_COLUMNS)) {
    if (input[field] !== undefined) {
      columns.push(column);
      values.push(input[field]);
    }
  }

  // Publishing timestamp mirrors is_active for a brand new product.
  columns.push('published_at');
  values.push(input.isActive === false ? null : new Date());

  const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');

  const product = await queryOne(
    `INSERT INTO products (${columns.join(', ')}) VALUES (${placeholders}) RETURNING *`,
    values,
  );

  if (input.images?.length) await replaceProductImages(product.id, input.images);

  delete product.search_document;
  return product;
}

export async function updateProduct(productId, input) {
  const existing = await queryOne('SELECT * FROM products WHERE id = $1', [productId]);
  if (!existing) throw new NotFoundError('Product');

  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(WRITABLE_COLUMNS)) {
    if (input[field] !== undefined) {
      values.push(input[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  // Renaming regenerates the slug only when the caller asked for it, so a
  // typo fix in the title does not silently break existing links.
  if (input.slug && input.slug !== existing.slug) {
    values.push(await uniqueSlug('products', input.slug, productId));
    assignments.push(`slug = $${values.length}`);
  }

  if (input.isActive === true && !existing.published_at) {
    values.push(new Date());
    assignments.push(`published_at = $${values.length}`);
  }

  if (assignments.length === 0 && !input.images) return existing;

  let product = existing;
  if (assignments.length > 0) {
    values.push(productId);
    product = await queryOne(
      `UPDATE products SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
  }

  if (input.images) await replaceProductImages(productId, input.images);

  delete product.search_document;
  return product;
}

/**
 * Replace a product's image set in one transaction.
 *
 * The first image becomes primary when none is flagged, so a product always
 * has something to show in a grid.
 */
export async function replaceProductImages(productId, images) {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM product_images WHERE product_id = $1', [productId]);

    const hasExplicitPrimary = images.some((image) => image.isPrimary);

    for (const [index, image] of images.entries()) {
      await client.query(
        `INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          productId,
          image.url,
          image.altText ?? '',
          image.sortOrder ?? index,
          hasExplicitPrimary ? Boolean(image.isPrimary) : index === 0,
        ],
      );
    }
  });
}

/**
 * Delete a product.
 *
 * Refused when the product appears in an order: `order_items.product_id` is
 * ON DELETE SET NULL, so the delete would succeed but quietly orphan the
 * history. Deactivating is the correct action for a discontinued product.
 */
export async function deleteProduct(productId) {
  const used = await queryOne('SELECT COUNT(*)::int AS count FROM order_items WHERE product_id = $1', [productId]);
  if (used.count > 0) {
    throw new BadRequestError(
      `This product appears in ${used.count} order(s). Deactivate it instead of deleting, so order history stays intact.`,
    );
  }

  const { rowCount } = await query('DELETE FROM products WHERE id = $1', [productId]);
  if (rowCount === 0) throw new NotFoundError('Product');
}

/** Adjust stock by a signed delta, clamped at zero. */
export async function adjustStock(productId, delta) {
  const product = await queryOne(
    'UPDATE products SET stock_quantity = GREATEST(0, stock_quantity + $1) WHERE id = $2 RETURNING id, name, stock_quantity',
    [delta, productId],
  );
  if (!product) throw new NotFoundError('Product');
  return product;
}

export default {
  listProducts,
  getProduct,
  getRelatedProducts,
  getCatalogFacets,
  incrementViewCount,
  createProduct,
  updateProduct,
  deleteProduct,
  replaceProductImages,
  adjustStock,
  SORT_OPTIONS,
};
