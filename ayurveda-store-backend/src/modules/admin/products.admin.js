/**
 * Product management in the CMS.
 *
 * Writes go through the same `product.service` the rest of the application
 * uses — the CMS adds the HTML form, the audit entry and the flash message,
 * not a second copy of the business rules.
 *
 * Validation reuses the Zod schemas from the API via `safeParseForm`, which
 * returns field errors instead of throwing, so a rejected submission can be
 * re-rendered with the admin's input intact rather than losing their work.
 */
import { queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { safeParseForm } from '../../middleware/validate.js';
import { recordAudit, diffFields } from '../../utils/audit.js';
import { createUploader, publicUrlFor, deleteUploadedFile } from '../../middleware/upload.js';
import { NotFoundError } from '../../utils/errors.js';
import * as productService from '../products/product.service.js';
import { createProductSchema, updateProductSchema } from '../products/product.schema.js';
import { revalidateStorefront } from '../../utils/revalidate.js';
import { renderPage, checkbox, nullIfBlank, linesToArray } from './admin.helpers.js';

const upload = createUploader('products');

/** Translate the HTML form body into the shape the Zod schema expects. */
function formToInput(body) {
  return {
    name: body.name,
    slug: nullIfBlank(body.slug) ?? undefined,
    sku: body.sku,
    shortDescription: body.shortDescription ?? '',
    description: body.description ?? '',
    price: body.price,
    compareAtPrice: nullIfBlank(body.compareAtPrice),
    costPrice: nullIfBlank(body.costPrice),
    categoryId: nullIfBlank(body.categoryId),
    stockQuantity: body.stockQuantity ?? 0,
    lowStockThreshold: body.lowStockThreshold ?? 5,
    trackInventory: checkbox(body.trackInventory),
    allowBackorder: checkbox(body.allowBackorder),
    // One benefit per line is far easier to edit than a JSON array.
    benefits: linesToArray(body.benefits),
    ingredients: nullIfBlank(body.ingredients),
    usageInstructions: nullIfBlank(body.usageInstructions),
    dosage: nullIfBlank(body.dosage),
    weightGrams: nullIfBlank(body.weightGrams),
    unitLabel: body.unitLabel || 'unit',
    badge: nullIfBlank(body.badge),
    isActive: checkbox(body.isActive),
    isFeatured: checkbox(body.isFeatured),
    metaTitle: nullIfBlank(body.metaTitle),
    metaDescription: nullIfBlank(body.metaDescription),
  };
}

/** GET /admin/products */
export const listProducts = asyncHandler(async (req, res) => {
  const filters = {
    page: req.query.page ?? 1,
    limit: 20,
    search: req.query.search || undefined,
    category: req.query.category || undefined,
    sort: req.query.sort || 'newest',
    isActive: req.query.status === 'active' ? true : req.query.status === 'inactive' ? false : undefined,
    lowStock: req.query.lowStock === 'true' ? true : undefined,
  };

  const [{ products, meta }, categories] = await Promise.all([
    // includeInactive: the CMS must show hidden products, unlike the storefront.
    productService.listProducts(filters, { includeInactive: true }),
    queryMany('SELECT id, slug, name FROM categories ORDER BY sort_order, name'),
  ]);

  return renderPage(res, 'pages/products/index', {
    title: 'Products',
    subtitle: `${meta.pagination.total} product${meta.pagination.total === 1 ? '' : 's'} in your catalogue`,
    pageActions: '<a class="btn btn-primary" href="/admin/products/new">+ New product</a>',
    products,
    meta,
    categories,
    query: req.query,
  });
});

/** GET /admin/products/new */
export const showCreateForm = asyncHandler(async (_req, res) => {
  const categories = await queryMany('SELECT id, name FROM categories ORDER BY sort_order, name');

  return renderPage(res, 'pages/products/form', {
    title: 'New product',
    subtitle: 'Add an item to your catalogue',
    product: null,
    images: [],
    categories,
    values: { isActive: true, trackInventory: true, stockQuantity: 0, lowStockThreshold: 5, unitLabel: 'unit' },
    errors: {},
  });
});

/** POST /admin/products */
export const createProduct = asyncHandler(async (req, res) => {
  const parsed = safeParseForm(createProductSchema, formToInput(req.body));

  if (!parsed.ok) {
    const categories = await queryMany('SELECT id, name FROM categories ORDER BY sort_order, name');
    return renderPage(res, 'pages/products/form', {
      status: 422,
      title: 'New product',
      product: null, images: [], categories,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const product = await productService.createProduct(parsed.data);

  revalidateStorefront(['catalogue']);
  await recordAudit({
    user: req.user, action: 'create', entityType: 'product',
    entityId: product.id, entityLabel: product.name, ip: req.ip,
  });

  return res.flashRedirect('success', `"${product.name}" created.`, `/admin/products/${product.id}/edit`);
});

/** GET /admin/products/:id/edit */
export const showEditForm = asyncHandler(async (req, res) => {
  const product = await queryOne('SELECT * FROM products WHERE id = $1', [req.params.id]);
  if (!product) throw new NotFoundError('Product');

  const [images, categories] = await Promise.all([
    queryMany('SELECT * FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order', [product.id]),
    queryMany('SELECT id, name FROM categories ORDER BY sort_order, name'),
  ]);

  return renderPage(res, 'pages/products/form', {
    title: product.name,
    subtitle: `SKU ${product.sku} · last updated ${new Date(product.updated_at).toLocaleDateString('en-GB')}`,
    product,
    images,
    categories,
    values: toFormValues(product),
    errors: {},
  });
});

/** POST /admin/products/:id */
export const updateProduct = asyncHandler(async (req, res) => {
  const before = await queryOne('SELECT * FROM products WHERE id = $1', [req.params.id]);
  if (!before) throw new NotFoundError('Product');

  const parsed = safeParseForm(updateProductSchema, formToInput(req.body));

  if (!parsed.ok) {
    const [images, categories] = await Promise.all([
      queryMany('SELECT * FROM product_images WHERE product_id = $1 ORDER BY sort_order', [before.id]),
      queryMany('SELECT id, name FROM categories ORDER BY sort_order, name'),
    ]);
    return renderPage(res, 'pages/products/form', {
      status: 422,
      title: before.name,
      product: before, images, categories,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const after = await productService.updateProduct(req.params.id, parsed.data);

  revalidateStorefront(['catalogue']);
  await recordAudit({
    user: req.user, action: 'update', entityType: 'product',
    entityId: after.id, entityLabel: after.name,
    // Only the changed fields, so the log stays readable.
    changes: diffFields(stripNoise(before), stripNoise(after)),
    ip: req.ip,
  });

  return res.flashRedirect('success', `"${after.name}" saved.`, `/admin/products/${after.id}/edit`);
});

/** POST /admin/products/:id/delete */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await queryOne('SELECT id, name FROM products WHERE id = $1', [req.params.id]);
  if (!product) throw new NotFoundError('Product');

  try {
    await productService.deleteProduct(req.params.id);
  } catch (error) {
    // The service refuses to delete a product that appears in an order; show
    // that reason rather than a generic failure.
    return res.flashRedirect('error', error.message, '/admin/products');
  }

  revalidateStorefront(['catalogue']);
  await recordAudit({
    user: req.user, action: 'delete', entityType: 'product',
    entityId: product.id, entityLabel: product.name, ip: req.ip,
  });

  return res.flashRedirect('success', `"${product.name}" deleted.`, '/admin/products');
});

/** POST /admin/products/:id/toggle — publish / unpublish in one click. */
export const toggleActive = asyncHandler(async (req, res) => {
  const product = await queryOne(
    'UPDATE products SET is_active = NOT is_active WHERE id = $1 RETURNING id, name, is_active',
    [req.params.id],
  );
  if (!product) throw new NotFoundError('Product');

  revalidateStorefront(['catalogue']);
  await recordAudit({
    user: req.user, action: product.is_active ? 'publish' : 'unpublish',
    entityType: 'product', entityId: product.id, entityLabel: product.name, ip: req.ip,
  });

  return res.flashRedirect(
    'success',
    `"${product.name}" is now ${product.is_active ? 'visible on the storefront' : 'hidden'}.`,
    req.get('referer') ?? '/admin/products',
  );
});

/** POST /admin/products/:id/stock — restock or correct a count. */
export const adjustStock = asyncHandler(async (req, res) => {
  const delta = Number.parseInt(req.body.delta, 10);

  if (!Number.isFinite(delta) || delta === 0) {
    return res.flashRedirect('error', 'Enter a non-zero whole number.', `/admin/products/${req.params.id}/edit`);
  }

  const product = await productService.adjustStock(req.params.id, delta);

  revalidateStorefront(['catalogue']);
  await recordAudit({
    user: req.user, action: 'adjust_stock', entityType: 'product',
    entityId: product.id, entityLabel: product.name,
    changes: { delta, newQuantity: product.stock_quantity }, ip: req.ip,
  });

  return res.flashRedirect(
    'success',
    `Stock for "${product.name}" ${delta > 0 ? 'increased' : 'reduced'} by ${Math.abs(delta)} — now ${product.stock_quantity}.`,
    `/admin/products/${product.id}/edit`,
  );
});

/**
 * POST /admin/products/:id/images
 *
 * multer runs inline here (rather than as route middleware) so an upload
 * failure can be reported as a flash message on the product page instead of a
 * bare error response.
 */
export const uploadImages = [
  upload.array('images', 8),
  asyncHandler(async (req, res) => {
    const product = await queryOne('SELECT id, name FROM products WHERE id = $1', [req.params.id]);
    if (!product) throw new NotFoundError('Product');

    if (!req.files?.length) {
      return res.flashRedirect('error', 'Choose at least one image to upload.', `/admin/products/${product.id}/edit`);
    }

    const existing = await queryOne('SELECT COUNT(*)::int AS count FROM product_images WHERE product_id = $1', [
      product.id,
    ]);

    for (const [index, file] of req.files.entries()) {
      const url = publicUrlFor('products', file.filename);
      await queryOne(
        `INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          product.id,
          url,
          `${product.name} - AyurVeda Store`,
          existing.count + index,
          // The very first image for a product becomes its primary.
          existing.count === 0 && index === 0,
        ],
      );

      // Mirror the file into the media library so it is reusable elsewhere.
      await queryOne(
        `INSERT INTO media_assets (filename, original_name, url, mime_type, size_bytes, folder, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,'products',$6) RETURNING id`,
        [file.filename, file.originalname, url, file.mimetype, file.size, req.user.id],
      );
    }

    revalidateStorefront(['catalogue']);
  await recordAudit({
      user: req.user, action: 'upload_images', entityType: 'product',
      entityId: product.id, entityLabel: product.name,
      changes: { count: req.files.length }, ip: req.ip,
    });

    return res.flashRedirect(
      'success',
      `${req.files.length} image${req.files.length === 1 ? '' : 's'} uploaded.`,
      `/admin/products/${product.id}/edit`,
    );
  }),
];

/** POST /admin/products/:id/images/:imageId/delete */
export const deleteImage = asyncHandler(async (req, res) => {
  const image = await queryOne('SELECT * FROM product_images WHERE id = $1 AND product_id = $2', [
    req.params.imageId,
    req.params.id,
  ]);
  if (!image) throw new NotFoundError('Image');

  await queryOne('DELETE FROM product_images WHERE id = $1 RETURNING id', [image.id]);

  // Remove the file from disk too, but only if it was uploaded here — a
  // pasted external URL has nothing local to delete.
  deleteUploadedFile(image.url);

  // If the primary was removed, promote whatever is now first so the product
  // still has a grid thumbnail.
  if (image.is_primary) {
    await queryOne(
      `UPDATE product_images SET is_primary = TRUE
        WHERE id = (SELECT id FROM product_images WHERE product_id = $1 ORDER BY sort_order LIMIT 1)
        RETURNING id`,
      [req.params.id],
    ).catch(() => null);
  }

  return res.flashRedirect('success', 'Image removed.', `/admin/products/${req.params.id}/edit`);
});

// ───────────────────────────── local helpers ─────────────────────────────────

/** Database row -> form field values. */
function toFormValues(product) {
  return {
    ...product,
    name: product.name,
    shortDescription: product.short_description,
    compareAtPrice: product.compare_at_price,
    costPrice: product.cost_price,
    categoryId: product.category_id,
    stockQuantity: product.stock_quantity,
    lowStockThreshold: product.low_stock_threshold,
    trackInventory: product.track_inventory,
    allowBackorder: product.allow_backorder,
    benefits: (product.benefits ?? []).join('\n'),
    usageInstructions: product.usage_instructions,
    weightGrams: product.weight_grams,
    unitLabel: product.unit_label,
    isActive: product.is_active,
    isFeatured: product.is_featured,
    metaTitle: product.meta_title,
    metaDescription: product.meta_description,
  };
}

/** Columns that change on every save and would spam the audit diff. */
const stripNoise = (row) => {
  const { updated_at, search_document, view_count, ...rest } = row ?? {};
  return rest;
};

export default {
  listProducts, showCreateForm, createProduct, showEditForm, updateProduct,
  deleteProduct, toggleActive, adjustStock, uploadImages, deleteImage,
};
