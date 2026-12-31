/**
 * Blog / wellness journal.
 *
 * Mirrors the product catalogue's approach: full-text search over a generated
 * tsvector, allow-listed sorting, offset pagination. Drafts are invisible to
 * the public API and only reachable through the CMS.
 */
import { query, queryOne, queryMany } from '../../config/db.js';
import { NotFoundError } from '../../utils/errors.js';
import { uniqueSlug } from '../../utils/slug.js';
import { parsePagination, buildPaginationMeta } from '../../utils/pagination.js';

const LIST_COLUMNS = `
  p.id, p.slug, p.title, p.excerpt, p.cover_image_url, p.author_name,
  p.tags, p.status, p.is_featured, p.read_minutes, p.view_count,
  p.published_at, p.created_at, p.updated_at,
  c.name AS category_name, c.slug AS category_slug
`;

/**
 * Estimate reading time from the body.
 *
 * 200 words/minute is the usual figure for web prose; HTML tags are stripped
 * first so markup does not inflate the count.
 */
export function estimateReadMinutes(body) {
  const words = String(body ?? '')
    .replace(/<[^>]*>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export async function listPosts(options = {}, { includeDrafts = false } = {}) {
  const pagination = parsePagination(options, 9);
  const conditions = [];
  const params = [];

  if (!includeDrafts) conditions.push("p.status = 'published'");
  if (options.status) {
    params.push(options.status);
    conditions.push(`p.status = $${params.length}`);
  }
  if (options.category) {
    params.push(options.category);
    conditions.push(`c.slug = $${params.length}`);
  }
  if (options.tag) {
    params.push(options.tag);
    conditions.push(`$${params.length} = ANY(p.tags)`);
  }
  if (options.featured === true) conditions.push('p.is_featured');
  if (options.search) {
    params.push(options.search);
    conditions.push(`(
      p.search_document @@ websearch_to_tsquery('english', $${params.length})
      OR p.title ILIKE '%' || $${params.length} || '%'
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = await queryOne(
    `SELECT COUNT(*)::int AS total FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id ${where}`,
    params,
  );

  const posts = await queryMany(
    `SELECT ${LIST_COLUMNS}
       FROM blog_posts p
       LEFT JOIN blog_categories c ON c.id = p.category_id
       ${where}
      ORDER BY p.is_featured DESC, COALESCE(p.published_at, p.created_at) DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pagination.limit, pagination.offset],
  );

  return { posts, meta: buildPaginationMeta(pagination, countRow.total) };
}

export async function getPost(slug, { includeDrafts = false } = {}) {
  const post = await queryOne(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM blog_posts p
       LEFT JOIN blog_categories c ON c.id = p.category_id
      WHERE p.slug = $1 ${includeDrafts ? '' : "AND p.status = 'published'"}`,
    [slug],
  );
  if (!post) throw new NotFoundError('Post');

  delete post.search_document;

  // Related posts: same category, excluding this one.
  const related = await queryMany(
    `SELECT ${LIST_COLUMNS}
       FROM blog_posts p
       LEFT JOIN blog_categories c ON c.id = p.category_id
      WHERE p.status = 'published'
        AND p.id <> $1
        AND (p.category_id = $2 OR p.tags && $3)
      ORDER BY p.published_at DESC
      LIMIT 3`,
    [post.id, post.category_id, post.tags],
  );

  return { ...post, related };
}

export const incrementPostViews = (postId) =>
  query('UPDATE blog_posts SET view_count = view_count + 1 WHERE id = $1', [postId]).catch(() => {});

export async function listCategories() {
  return queryMany(
    `SELECT c.id, c.slug, c.name, c.description,
            COUNT(p.id) FILTER (WHERE p.status = 'published')::int AS post_count
       FROM blog_categories c
       LEFT JOIN blog_posts p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order, c.name`,
  );
}

/** Distinct tags across published posts, with usage counts. */
export async function listTags() {
  return queryMany(
    `SELECT tag, COUNT(*)::int AS post_count
       FROM blog_posts, unnest(tags) AS tag
      WHERE status = 'published'
      GROUP BY tag
      ORDER BY post_count DESC, tag
      LIMIT 30`,
  );
}

// ───────────────────────────── admin writes ──────────────────────────────────

export async function createPost(input, authorId = null) {
  const slug = await uniqueSlug('blog_posts', input.slug || input.title);
  const status = input.status ?? 'draft';

  return queryOne(
    `INSERT INTO blog_posts (
       slug, title, excerpt, body, cover_image_url, category_id, author_id,
       author_name, tags, status, is_featured, read_minutes,
       meta_title, meta_description, published_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      slug,
      input.title,
      input.excerpt ?? '',
      input.body ?? '',
      input.coverImageUrl ?? null,
      input.categoryId ?? null,
      authorId,
      input.authorName ?? 'AyurVeda Team',
      input.tags ?? [],
      status,
      input.isFeatured ?? false,
      estimateReadMinutes(input.body),
      input.metaTitle ?? null,
      input.metaDescription ?? null,
      // The CHECK constraint requires a date on any published post.
      status === 'published' ? new Date() : null,
    ],
  );
}

export async function updatePost(postId, input) {
  const existing = await queryOne('SELECT * FROM blog_posts WHERE id = $1', [postId]);
  if (!existing) throw new NotFoundError('Post');

  const columnFor = {
    title: 'title',
    excerpt: 'excerpt',
    body: 'body',
    coverImageUrl: 'cover_image_url',
    categoryId: 'category_id',
    authorName: 'author_name',
    tags: 'tags',
    status: 'status',
    isFeatured: 'is_featured',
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

  if (input.body !== undefined) {
    values.push(estimateReadMinutes(input.body));
    assignments.push(`read_minutes = $${values.length}`);
  }

  if (input.slug && input.slug !== existing.slug) {
    values.push(await uniqueSlug('blog_posts', input.slug, postId));
    assignments.push(`slug = $${values.length}`);
  }

  // Publishing for the first time stamps the date; unpublishing keeps it, so
  // re-publishing does not reorder the archive.
  if (input.status === 'published' && !existing.published_at) {
    values.push(new Date());
    assignments.push(`published_at = $${values.length}`);
  }

  if (assignments.length === 0) return existing;

  values.push(postId);
  const post = await queryOne(
    `UPDATE blog_posts SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
    values,
  );
  delete post.search_document;
  return post;
}

export async function deletePost(postId) {
  const { rowCount } = await query('DELETE FROM blog_posts WHERE id = $1', [postId]);
  if (rowCount === 0) throw new NotFoundError('Post');
}

export async function createCategory(input) {
  const slug = await uniqueSlug('blog_categories', input.slug || input.name);
  return queryOne(
    'INSERT INTO blog_categories (slug, name, description, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
    [slug, input.name, input.description ?? null, input.sortOrder ?? 0],
  );
}

export async function deleteCategory(categoryId) {
  const { rowCount } = await query('DELETE FROM blog_categories WHERE id = $1', [categoryId]);
  if (rowCount === 0) throw new NotFoundError('Blog category');
}

export default {
  listPosts,
  getPost,
  incrementPostViews,
  listCategories,
  listTags,
  createPost,
  updatePost,
  deletePost,
  createCategory,
  deleteCategory,
  estimateReadMinutes,
};
