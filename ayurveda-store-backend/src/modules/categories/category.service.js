/**
 * Product categories.
 *
 * Stored as a tree but served flat with a `children` array, because that is
 * the shape a navigation menu wants. `product_count` is computed in the same
 * query so the filter sidebar can show "Skin Care (8)" without N+1 lookups.
 */
import { query, queryOne, queryMany } from '../../config/db.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import { uniqueSlug } from '../../utils/slug.js';

const CATEGORY_COLUMNS = `
  c.id, c.slug, c.name, c.description, c.image_url, c.icon,
  c.parent_id, c.sort_order, c.is_active, c.meta_title, c.meta_description,
  c.created_at, c.updated_at
`;

/**
 * List categories with their active-product counts.
 *
 * @param {{ includeInactive?: boolean, includeEmpty?: boolean }} options
 */
export async function listCategories({ includeInactive = false, includeEmpty = true } = {}) {
  const rows = await queryMany(
    `SELECT ${CATEGORY_COLUMNS},
            COUNT(p.id)::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active
      ${includeInactive ? '' : 'WHERE c.is_active'}
      GROUP BY c.id
      ${includeEmpty ? '' : 'HAVING COUNT(p.id) > 0'}
      ORDER BY c.sort_order, c.name`,
  );

  // Attach children in a single pass rather than re-querying per parent.
  const byId = new Map(rows.map((row) => [row.id, { ...row, children: [] }]));
  const roots = [];

  for (const node of byId.values()) {
    const parent = node.parent_id ? byId.get(node.parent_id) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  return { flat: rows, tree: roots };
}

export async function getCategory(identifier, { includeInactive = false } = {}) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

  const category = await queryOne(
    `SELECT ${CATEGORY_COLUMNS},
            (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.is_active) AS product_count
       FROM categories c
      WHERE ${isUuid ? 'c.id = $1' : 'c.slug = $1'}
        ${includeInactive ? '' : 'AND c.is_active'}`,
    [identifier],
  );

  if (!category) throw new NotFoundError('Category');
  return category;
}

export async function createCategory(input) {
  const slug = await uniqueSlug('categories', input.slug || input.name);

  return queryOne(
    `INSERT INTO categories (slug, name, description, image_url, icon, parent_id, sort_order, is_active, meta_title, meta_description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      slug,
      input.name,
      input.description ?? null,
      input.imageUrl ?? null,
      input.icon ?? null,
      input.parentId ?? null,
      input.sortOrder ?? 0,
      input.isActive ?? true,
      input.metaTitle ?? null,
      input.metaDescription ?? null,
    ],
  );
}

export async function updateCategory(categoryId, input) {
  const existing = await queryOne('SELECT * FROM categories WHERE id = $1', [categoryId]);
  if (!existing) throw new NotFoundError('Category');

  // A category cannot be its own ancestor, or the tree walk would never end.
  if (input.parentId) {
    if (input.parentId === categoryId) throw new BadRequestError('A category cannot be its own parent.');
    const createsCycle = await queryOne(
      `WITH RECURSIVE ancestors AS (
         SELECT id, parent_id FROM categories WHERE id = $1
         UNION ALL
         SELECT c.id, c.parent_id FROM categories c JOIN ancestors a ON c.id = a.parent_id
       )
       SELECT 1 FROM ancestors WHERE id = $2`,
      [input.parentId, categoryId],
    );
    if (createsCycle) throw new BadRequestError('That parent would create a loop in the category tree.');
  }

  const columnFor = {
    name: 'name',
    description: 'description',
    imageUrl: 'image_url',
    icon: 'icon',
    parentId: 'parent_id',
    sortOrder: 'sort_order',
    isActive: 'is_active',
    metaTitle: 'meta_title',
    metaDescription: 'meta_description',
  };

  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(columnFor)) {
    if (input[field] !== undefined) {
      values.push(input[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (input.slug && input.slug !== existing.slug) {
    values.push(await uniqueSlug('categories', input.slug, categoryId));
    assignments.push(`slug = $${values.length}`);
  }

  if (assignments.length === 0) return existing;

  values.push(categoryId);
  return queryOne(
    `UPDATE categories SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
    values,
  );
}

/**
 * Delete a category.
 *
 * Products referencing it are set to NULL by the foreign key, so the delete is
 * safe, but we warn rather than silently uncategorising a large catalogue.
 */
export async function deleteCategory(categoryId) {
  const counts = await queryOne(
    `SELECT (SELECT COUNT(*)::int FROM products WHERE category_id = $1)   AS products,
            (SELECT COUNT(*)::int FROM categories WHERE parent_id = $1)   AS children`,
    [categoryId],
  );

  if (counts.children > 0) {
    throw new BadRequestError(`Move or delete the ${counts.children} sub-categories first.`);
  }

  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [categoryId]);
  if (rowCount === 0) throw new NotFoundError('Category');

  return { uncategorisedProducts: counts.products };
}

export default { listCategories, getCategory, createCategory, updateCategory, deleteCategory };
