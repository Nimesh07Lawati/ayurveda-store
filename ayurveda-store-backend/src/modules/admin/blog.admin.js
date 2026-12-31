/**
 * Blog management.
 *
 * Posts have a draft/published workflow, so the CMS shows drafts (which the
 * public API hides) and lets an admin preview before publishing.
 */
import { z } from 'zod';
import { query, queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { safeParseForm } from '../../middleware/validate.js';
import { recordAudit, diffFields } from '../../utils/audit.js';
import { NotFoundError } from '../../utils/errors.js';
import * as blogService from '../blog/blog.service.js';
import { revalidateStorefront } from '../../utils/revalidate.js';
import { renderPage, checkbox, nullIfBlank, csvToArray } from './admin.helpers.js';

const postSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  slug: z.string().trim().max(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens only').optional(),
  excerpt: z.string().trim().max(500).default(''),
  body: z.string().max(200000).default(''),
  coverImageUrl: z.string().trim().max(500).nullish(),
  categoryId: z.string().uuid('Select a valid category').nullish(),
  authorName: z.string().trim().max(120).default('AyurVeda Team'),
  tags: z.array(z.string().trim().max(40)).max(15).default([]),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  isFeatured: z.coerce.boolean().default(false),
  metaTitle: z.string().trim().max(200).nullish(),
  metaDescription: z.string().trim().max(400).nullish(),
});

const formToInput = (body) => ({
  title: body.title,
  slug: nullIfBlank(body.slug) ?? undefined,
  excerpt: body.excerpt ?? '',
  body: body.body ?? '',
  coverImageUrl: nullIfBlank(body.coverImageUrl),
  categoryId: nullIfBlank(body.categoryId),
  authorName: body.authorName || 'AyurVeda Team',
  tags: csvToArray(body.tags),
  status: body.status,
  isFeatured: checkbox(body.isFeatured),
  metaTitle: nullIfBlank(body.metaTitle),
  metaDescription: nullIfBlank(body.metaDescription),
});

/** GET /admin/blog */
export const listPosts = asyncHandler(async (req, res) => {
  const [{ posts, meta }, categories] = await Promise.all([
    blogService.listPosts(
      { page: req.query.page ?? 1, limit: 20, status: req.query.status || undefined, search: req.query.search || undefined },
      { includeDrafts: true },
    ),
    blogService.listCategories(),
  ]);

  return renderPage(res, 'pages/blog/index', {
    title: 'Blog',
    subtitle: `${meta.pagination.total} post${meta.pagination.total === 1 ? '' : 's'}`,
    pageActions: '<a class="btn btn-primary" href="/admin/blog/new">+ New post</a>',
    posts,
    meta,
    categories,
    query: req.query,
  });
});

/** GET /admin/blog/new  and  /admin/blog/:id/edit */
export const showPostForm = asyncHandler(async (req, res) => {
  const post = req.params.id ? await queryOne('SELECT * FROM blog_posts WHERE id = $1', [req.params.id]) : null;
  if (req.params.id && !post) throw new NotFoundError('Post');

  const categories = await queryMany('SELECT id, name FROM blog_categories ORDER BY sort_order, name');

  return renderPage(res, 'pages/blog/form', {
    title: post ? post.title : 'New post',
    subtitle: post ? `/${post.slug} · ${post.read_minutes} min read` : 'Write a new journal entry',
    post,
    categories,
    values: post
      ? {
          ...post,
          coverImageUrl: post.cover_image_url,
          categoryId: post.category_id,
          authorName: post.author_name,
          tags: (post.tags ?? []).join(', '),
          isFeatured: post.is_featured,
          metaTitle: post.meta_title,
          metaDescription: post.meta_description,
        }
      : { status: 'draft', authorName: 'AyurVeda Team', body: '', excerpt: '' },
  });
});

/** POST /admin/blog */
export const createPost = asyncHandler(async (req, res) => {
  const parsed = safeParseForm(postSchema, formToInput(req.body));

  if (!parsed.ok) {
    const categories = await queryMany('SELECT id, name FROM blog_categories ORDER BY name');
    return renderPage(res, 'pages/blog/form', {
      status: 422, title: 'New post', post: null, categories,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const post = await blogService.createPost(parsed.data, req.user.id);

  revalidateStorefront(['blog']);
  await recordAudit({
    user: req.user, action: 'create', entityType: 'blog_post',
    entityId: post.id, entityLabel: post.title, ip: req.ip,
  });

  return res.flashRedirect(
    'success',
    `Post "${post.title}" created as ${post.status}.`,
    `/admin/blog/${post.id}/edit`,
  );
});

/** POST /admin/blog/:id */
export const updatePost = asyncHandler(async (req, res) => {
  const before = await queryOne('SELECT * FROM blog_posts WHERE id = $1', [req.params.id]);
  if (!before) throw new NotFoundError('Post');

  const parsed = safeParseForm(postSchema, formToInput(req.body));

  if (!parsed.ok) {
    const categories = await queryMany('SELECT id, name FROM blog_categories ORDER BY name');
    return renderPage(res, 'pages/blog/form', {
      status: 422, title: before.title, post: before, categories,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const after = await blogService.updatePost(req.params.id, {
    ...parsed.data,
    slug: nullIfBlank(req.body.slug) ?? undefined,
  });

  revalidateStorefront(['blog']);
  await recordAudit({
    user: req.user, action: 'update', entityType: 'blog_post',
    entityId: after.id, entityLabel: after.title,
    changes: diffFields(
      { ...before, updated_at: undefined, search_document: undefined, view_count: undefined },
      { ...after, updated_at: undefined, search_document: undefined, view_count: undefined },
    ),
    ip: req.ip,
  });

  return res.flashRedirect('success', `Post "${after.title}" saved.`, `/admin/blog/${after.id}/edit`);
});

/** POST /admin/blog/:id/delete */
export const deletePost = asyncHandler(async (req, res) => {
  const post = await queryOne('SELECT id, title FROM blog_posts WHERE id = $1', [req.params.id]);
  if (!post) throw new NotFoundError('Post');

  await blogService.deletePost(post.id);

  revalidateStorefront(['blog']);
  await recordAudit({
    user: req.user, action: 'delete', entityType: 'blog_post',
    entityId: post.id, entityLabel: post.title, ip: req.ip,
  });

  return res.flashRedirect('success', `Post "${post.title}" deleted.`, '/admin/blog');
});

/** POST /admin/blog-categories */
export const createCategory = asyncHandler(async (req, res) => {
  if (!req.body.name?.trim()) {
    return res.flashRedirect('error', 'A category name is required.', '/admin/blog');
  }

  const category = await blogService.createCategory({
    name: req.body.name.trim(),
    description: nullIfBlank(req.body.description),
    sortOrder: Number(req.body.sortOrder) || 0,
  });

  return res.flashRedirect('success', `Category "${category.name}" added.`, '/admin/blog');
});

/** POST /admin/blog-categories/:id/delete */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await queryOne('SELECT name FROM blog_categories WHERE id = $1', [req.params.id]);
  if (!category) throw new NotFoundError('Blog category');

  // Posts referencing it are set to NULL by the foreign key, so this is safe.
  await query('DELETE FROM blog_categories WHERE id = $1', [req.params.id]);

  return res.flashRedirect('success', `Category "${category.name}" deleted.`, '/admin/blog');
});

export default { listPosts, showPostForm, createPost, updatePost, deletePost, createCategory, deleteCategory };
