/**
 * Category management.
 *
 * Small enough that the list and the form share one page shape; the heavy
 * lifting (slug uniqueness, cycle detection) lives in `category.service`.
 */
import { z } from 'zod';
import { queryMany, queryOne } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { safeParseForm } from '../../middleware/validate.js';
import { recordAudit, diffFields } from '../../utils/audit.js';
import { NotFoundError } from '../../utils/errors.js';
import * as categoryService from '../categories/category.service.js';
import { invalidateContentCache } from '../content/content.service.js';
import { revalidateStorefront } from '../../utils/revalidate.js';
import { renderPage, checkbox, nullIfBlank } from './admin.helpers.js';

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  slug: z.string().trim().max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens only').optional(),
  description: z.string().trim().max(1000).nullish(),
  imageUrl: z.string().trim().max(500).nullish(),
  icon: z.string().trim().max(60).nullish(),
  parentId: z.string().uuid('Select a valid parent').nullish(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.coerce.boolean().default(true),
  metaTitle: z.string().trim().max(200).nullish(),
  metaDescription: z.string().trim().max(400).nullish(),
});

const formToInput = (body) => ({
  name: body.name,
  slug: nullIfBlank(body.slug) ?? undefined,
  description: nullIfBlank(body.description),
  imageUrl: nullIfBlank(body.imageUrl),
  icon: nullIfBlank(body.icon),
  parentId: nullIfBlank(body.parentId),
  sortOrder: body.sortOrder ?? 0,
  isActive: checkbox(body.isActive),
  metaTitle: nullIfBlank(body.metaTitle),
  metaDescription: nullIfBlank(body.metaDescription),
});

/** GET /admin/categories */
export const listCategories = asyncHandler(async (_req, res) => {
  const { flat } = await categoryService.listCategories({ includeInactive: true });

  return renderPage(res, 'pages/categories/index', {
    title: 'Categories',
    subtitle: `${flat.length} categor${flat.length === 1 ? 'y' : 'ies'}`,
    pageActions: '<a class="btn btn-primary" href="/admin/categories/new">+ New category</a>',
    categories: flat,
  });
});

/** GET /admin/categories/new  and  /admin/categories/:id/edit */
export const showCreateForm = asyncHandler(async (_req, res) => {
  const parents = await queryMany('SELECT id, name FROM categories ORDER BY sort_order, name');
  return renderPage(res, 'pages/categories/form', {
    title: 'New category',
    category: null,
    parents,
    values: { isActive: true, sortOrder: 0 },
  });
});

export const showEditForm = asyncHandler(async (req, res) => {
  const category = await queryOne('SELECT * FROM categories WHERE id = $1', [req.params.id]);
  if (!category) throw new NotFoundError('Category');

  // A category cannot be its own parent, so exclude it from the options.
  const parents = await queryMany('SELECT id, name FROM categories WHERE id <> $1 ORDER BY sort_order, name', [
    category.id,
  ]);

  return renderPage(res, 'pages/categories/form', {
    title: category.name,
    subtitle: `/${category.slug}`,
    category,
    parents,
    values: {
      ...category,
      imageUrl: category.image_url,
      parentId: category.parent_id,
      sortOrder: category.sort_order,
      isActive: category.is_active,
      metaTitle: category.meta_title,
      metaDescription: category.meta_description,
    },
  });
});

/** POST /admin/categories */
export const createCategory = asyncHandler(async (req, res) => {
  const parsed = safeParseForm(categorySchema, formToInput(req.body));

  if (!parsed.ok) {
    const parents = await queryMany('SELECT id, name FROM categories ORDER BY sort_order, name');
    return renderPage(res, 'pages/categories/form', {
      status: 422, title: 'New category', category: null, parents,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const category = await categoryService.createCategory(parsed.data);
  invalidateContentCache();
  revalidateStorefront(['catalogue', 'content']);

  await recordAudit({
    user: req.user, action: 'create', entityType: 'category',
    entityId: category.id, entityLabel: category.name, ip: req.ip,
  });

  return res.flashRedirect('success', `Category "${category.name}" created.`, '/admin/categories');
});

/** POST /admin/categories/:id */
export const updateCategory = asyncHandler(async (req, res) => {
  const before = await queryOne('SELECT * FROM categories WHERE id = $1', [req.params.id]);
  if (!before) throw new NotFoundError('Category');

  const parsed = safeParseForm(categorySchema.partial(), formToInput(req.body));

  if (!parsed.ok) {
    const parents = await queryMany('SELECT id, name FROM categories WHERE id <> $1 ORDER BY name', [before.id]);
    return renderPage(res, 'pages/categories/form', {
      status: 422, title: before.name, category: before, parents,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  let after;
  try {
    after = await categoryService.updateCategory(req.params.id, { ...parsed.data, slug: nullIfBlank(req.body.slug) });
  } catch (error) {
    // Cycle detection and similar rules surface as readable messages.
    return res.flashRedirect('error', error.message, `/admin/categories/${req.params.id}/edit`);
  }

  invalidateContentCache();
  revalidateStorefront(['catalogue', 'content']);

  await recordAudit({
    user: req.user, action: 'update', entityType: 'category',
    entityId: after.id, entityLabel: after.name,
    changes: diffFields(before, after), ip: req.ip,
  });

  return res.flashRedirect('success', `Category "${after.name}" saved.`, '/admin/categories');
});

/** POST /admin/categories/:id/delete */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await queryOne('SELECT id, name FROM categories WHERE id = $1', [req.params.id]);
  if (!category) throw new NotFoundError('Category');

  let result;
  try {
    result = await categoryService.deleteCategory(req.params.id);
  } catch (error) {
    return res.flashRedirect('error', error.message, '/admin/categories');
  }

  invalidateContentCache();
  revalidateStorefront(['catalogue', 'content']);

  await recordAudit({
    user: req.user, action: 'delete', entityType: 'category',
    entityId: category.id, entityLabel: category.name, ip: req.ip,
  });

  const note = result.uncategorisedProducts > 0
    ? ` ${result.uncategorisedProducts} product(s) are now uncategorised.`
    : '';

  return res.flashRedirect('success', `Category "${category.name}" deleted.${note}`, '/admin/categories');
});

export default { listCategories, showCreateForm, showEditForm, createCategory, updateCategory, deleteCategory };
