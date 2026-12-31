/**
 * Site content management — the core of the CMS.
 *
 * Covers the four content stores described in migration 004:
 *   content_blocks   positional page copy (hero headline, feature cards)
 *   site_settings    global scalars (store name, phone, shipping thresholds)
 *   pages            long-form documents (About, Privacy, Shipping)
 *   navigation_items header and footer menus
 * plus FAQs and testimonials.
 *
 * Blocks and settings store their value as JSONB, so the edit form must decode
 * the stored JSON into whatever widget suits the declared type, then re-encode
 * it on save. `parseBlockValue` and `parseSettingValue` are the two halves of
 * that conversion and are the only places that know the mapping.
 */
import { z } from 'zod';
import { query, queryOne, queryMany, withTransaction } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { safeParseForm } from '../../middleware/validate.js';
import { recordAudit, diffFields } from '../../utils/audit.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import { uniqueSlug } from '../../utils/slug.js';
import * as contentService from '../content/content.service.js';
import { revalidateStorefront } from '../../utils/revalidate.js';
import { renderPage, checkbox, nullIfBlank, linesToArray } from './admin.helpers.js';

// ═══════════════════════════ content blocks ═════════════════════════════════

/**
 * Decode a submitted form value into the JSONB shape the block declares.
 *
 * The form always posts strings, so each block type needs its own parse. An
 * invalid JSON payload throws rather than silently storing a string where the
 * storefront expects an object — that would break the page at render time.
 */
function parseBlockValue(blockType, raw) {
  const value = raw ?? '';

  switch (blockType) {
    case 'number': {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new BadRequestError('Enter a valid number.');
      return parsed;
    }
    case 'boolean':
      return checkbox(value);
    case 'list':
    case 'json': {
      if (String(value).trim() === '') return blockType === 'list' ? [] : {};
      try {
        return JSON.parse(value);
      } catch (error) {
        throw new BadRequestError(`Invalid JSON: ${error.message}`);
      }
    }
    default:
      // text, textarea, richtext, image, url all store a plain string.
      return String(value);
  }
}

/** Encode a stored JSONB value back into something a form field can hold. */
function blockValueToField(blockType, value) {
  if (blockType === 'list' || blockType === 'json') {
    return JSON.stringify(value ?? (blockType === 'list' ? [] : {}), null, 2);
  }
  if (blockType === 'boolean') return Boolean(value);
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

/** GET /admin/content */
export const showContentBlocks = asyncHandler(async (_req, res) => {
  const groups = await contentService.getAllBlocksGrouped();

  // Pre-render each value into its field representation so the template stays
  // presentation-only.
  for (const group of groups) {
    for (const block of group.blocks) {
      block.fieldValue = blockValueToField(block.block_type, block.value);
    }
  }

  return renderPage(res, 'pages/content/blocks', {
    title: 'Site content',
    subtitle: 'Edit the copy that appears on your storefront pages',
    groups,
  });
});

/**
 * POST /admin/content
 *
 * Saves every block on the page in one transaction. Submitting the whole form
 * (rather than one block at a time) matches how an admin actually works —
 * they tweak several related strings, then save once.
 */
export const updateContentBlocks = asyncHandler(async (req, res) => {
  const blocks = await queryMany('SELECT id, page, key, label, block_type, value FROM content_blocks');
  const changes = {};
  const problems = [];

  await withTransaction(async (client) => {
    for (const block of blocks) {
      // Fields are named block_<uuid> to avoid collisions between pages that
      // use the same key.
      const fieldName = `block_${block.id}`;

      // Unchecked checkboxes are simply absent from the body; for boolean
      // blocks that absence means `false`, for every other type it means the
      // field was not on the submitted page and must be left alone.
      const submitted = Object.hasOwn(req.body, fieldName)
        ? req.body[fieldName]
        : block.block_type === 'boolean'
          ? 'off'
          : undefined;

      if (submitted === undefined) continue;

      let parsed;
      try {
        parsed = parseBlockValue(block.block_type, submitted);
      } catch (error) {
        problems.push(`${block.label}: ${error.message}`);
        continue;
      }

      if (JSON.stringify(parsed) === JSON.stringify(block.value)) continue;

      await client.query(
        'UPDATE content_blocks SET value = $1::jsonb, updated_by = $2 WHERE id = $3',
        [JSON.stringify(parsed), req.user.id, block.id],
      );
      changes[`${block.page}.${block.key}`] = { from: block.value, to: parsed };
    }
  });

  // Edits must show on the storefront immediately, not after the cache TTL.
  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  if (problems.length > 0) {
    return res.flashRedirect('error', `Some blocks were not saved — ${problems.join('; ')}`, '/admin/content');
  }

  const changedCount = Object.keys(changes).length;
  if (changedCount === 0) {
    return res.flashRedirect('info', 'No changes to save.', '/admin/content');
  }

  await recordAudit({
    user: req.user, action: 'update', entityType: 'content_blocks',
    entityLabel: `${changedCount} block(s)`, changes, ip: req.ip,
  });

  return res.flashRedirect(
    'success',
    `${changedCount} content block${changedCount === 1 ? '' : 's'} updated — live on the storefront now.`,
    '/admin/content',
  );
});

// ═══════════════════════════ site settings ══════════════════════════════════

/** Decode a submitted setting according to its declared input type. */
function parseSettingValue(inputType, raw) {
  switch (inputType) {
    case 'number': {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) throw new BadRequestError('Enter a valid number.');
      return parsed;
    }
    case 'boolean':
      return checkbox(raw);
    case 'json': {
      if (String(raw ?? '').trim() === '') return {};
      try {
        return JSON.parse(raw);
      } catch (error) {
        throw new BadRequestError(`Invalid JSON: ${error.message}`);
      }
    }
    default:
      return String(raw ?? '');
  }
}

/** GET /admin/settings */
export const showSettings = asyncHandler(async (_req, res) => {
  const groups = await contentService.getAllSettingsGrouped();

  for (const group of groups) {
    for (const setting of group.settings) {
      setting.fieldValue =
        setting.input_type === 'json'
          ? JSON.stringify(setting.value, null, 2)
          : setting.input_type === 'boolean'
            ? Boolean(setting.value)
            : (setting.value ?? '');
    }
  }

  return renderPage(res, 'pages/content/settings', {
    title: 'Settings',
    subtitle: 'Store identity, contact details and commerce rules',
    groups,
  });
});

/** POST /admin/settings */
export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await queryMany('SELECT key, value, label, input_type FROM site_settings');
  const changes = {};
  const problems = [];

  await withTransaction(async (client) => {
    for (const setting of settings) {
      const fieldName = `setting_${setting.key}`;
      const submitted = Object.hasOwn(req.body, fieldName)
        ? req.body[fieldName]
        : setting.input_type === 'boolean'
          ? 'off'
          : undefined;

      if (submitted === undefined) continue;

      let parsed;
      try {
        parsed = parseSettingValue(setting.input_type, submitted);
      } catch (error) {
        problems.push(`${setting.label}: ${error.message}`);
        continue;
      }

      if (JSON.stringify(parsed) === JSON.stringify(setting.value)) continue;

      await client.query('UPDATE site_settings SET value = $1::jsonb, updated_by = $2 WHERE key = $3', [
        JSON.stringify(parsed),
        req.user.id,
        setting.key,
      ]);
      changes[setting.key] = { from: setting.value, to: parsed };
    }
  });

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  if (problems.length > 0) {
    return res.flashRedirect('error', `Some settings were not saved — ${problems.join('; ')}`, '/admin/settings');
  }

  const changedCount = Object.keys(changes).length;
  if (changedCount === 0) return res.flashRedirect('info', 'No changes to save.', '/admin/settings');

  await recordAudit({
    user: req.user, action: 'update', entityType: 'site_settings',
    entityLabel: `${changedCount} setting(s)`, changes, ip: req.ip,
  });

  return res.flashRedirect('success', `${changedCount} setting${changedCount === 1 ? '' : 's'} updated.`, '/admin/settings');
});

// ═════════════════════════════ pages ═══════════════════════════════════════

const pageSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(200),
  slug: z.string().trim().max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens only').optional(),
  excerpt: z.string().trim().max(500).nullish(),
  body: z.string().max(100000).default(''),
  heroImageUrl: z.string().trim().max(500).nullish(),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  metaTitle: z.string().trim().max(200).nullish(),
  metaDescription: z.string().trim().max(400).nullish(),
});

/** GET /admin/pages */
export const listPages = asyncHandler(async (_req, res) => {
  const pages = await contentService.listPages({ includeDrafts: true });

  return renderPage(res, 'pages/content/pages', {
    title: 'Pages',
    subtitle: 'Long-form documents linked from your storefront',
    pageActions: '<a class="btn btn-primary" href="/admin/pages/new">+ New page</a>',
    pages,
  });
});

/** GET /admin/pages/new  and  /admin/pages/:id/edit */
export const showPageForm = asyncHandler(async (req, res) => {
  const page = req.params.id ? await queryOne('SELECT * FROM pages WHERE id = $1', [req.params.id]) : null;
  if (req.params.id && !page) throw new NotFoundError('Page');

  return renderPage(res, 'pages/content/page-form', {
    title: page ? page.title : 'New page',
    subtitle: page ? `/${page.slug}` : 'Create a standalone content page',
    page,
    values: page
      ? { ...page, heroImageUrl: page.hero_image_url, metaTitle: page.meta_title, metaDescription: page.meta_description }
      : { status: 'draft', body: '' },
  });
});

/** POST /admin/pages */
export const createPage = asyncHandler(async (req, res) => {
  const parsed = safeParseForm(pageSchema, {
    title: req.body.title,
    slug: nullIfBlank(req.body.slug) ?? undefined,
    excerpt: nullIfBlank(req.body.excerpt),
    body: req.body.body ?? '',
    heroImageUrl: nullIfBlank(req.body.heroImageUrl),
    status: req.body.status,
    metaTitle: nullIfBlank(req.body.metaTitle),
    metaDescription: nullIfBlank(req.body.metaDescription),
  });

  if (!parsed.ok) {
    return renderPage(res, 'pages/content/page-form', {
      status: 422, title: 'New page', page: null,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const data = parsed.data;
  const slug = await uniqueSlug('pages', data.slug || data.title);

  const page = await queryOne(
    `INSERT INTO pages (slug, title, excerpt, body, hero_image_url, status, meta_title, meta_description, published_at, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [
      slug, data.title, data.excerpt, data.body, data.heroImageUrl, data.status,
      data.metaTitle, data.metaDescription,
      data.status === 'published' ? new Date() : null,
      req.user.id,
    ],
  );

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  await recordAudit({
    user: req.user, action: 'create', entityType: 'page',
    entityId: page.id, entityLabel: page.title, ip: req.ip,
  });

  return res.flashRedirect('success', `Page "${page.title}" created.`, `/admin/pages/${page.id}/edit`);
});

/** POST /admin/pages/:id */
export const updatePage = asyncHandler(async (req, res) => {
  const before = await queryOne('SELECT * FROM pages WHERE id = $1', [req.params.id]);
  if (!before) throw new NotFoundError('Page');

  const parsed = safeParseForm(pageSchema, {
    title: req.body.title,
    slug: nullIfBlank(req.body.slug) ?? undefined,
    excerpt: nullIfBlank(req.body.excerpt),
    body: req.body.body ?? '',
    heroImageUrl: nullIfBlank(req.body.heroImageUrl),
    status: req.body.status,
    metaTitle: nullIfBlank(req.body.metaTitle),
    metaDescription: nullIfBlank(req.body.metaDescription),
  });

  if (!parsed.ok) {
    return renderPage(res, 'pages/content/page-form', {
      status: 422, title: before.title, page: before,
      values: req.body, errors: parsed.errors,
      flash: { type: 'error', message: 'Please correct the highlighted fields.' },
    });
  }

  const data = parsed.data;
  // A system page's slug is referenced by the storefront footer; changing it
  // would produce a dead link, so it is pinned.
  const slug = before.is_system
    ? before.slug
    : data.slug && data.slug !== before.slug
      ? await uniqueSlug('pages', data.slug, before.id)
      : before.slug;

  const after = await queryOne(
    `UPDATE pages
        SET slug = $1, title = $2, excerpt = $3, body = $4, hero_image_url = $5,
            status = $6, meta_title = $7, meta_description = $8,
            published_at = CASE WHEN $6 = 'published' AND published_at IS NULL THEN now() ELSE published_at END,
            updated_by = $9
      WHERE id = $10
      RETURNING *`,
    [slug, data.title, data.excerpt, data.body, data.heroImageUrl, data.status,
     data.metaTitle, data.metaDescription, req.user.id, before.id],
  );

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  await recordAudit({
    user: req.user, action: 'update', entityType: 'page',
    entityId: after.id, entityLabel: after.title,
    changes: diffFields({ ...before, updated_at: undefined }, { ...after, updated_at: undefined }),
    ip: req.ip,
  });

  const note = before.is_system && data.slug && data.slug !== before.slug
    ? ' (The URL of a system page cannot be changed.)'
    : '';

  return res.flashRedirect('success', `Page "${after.title}" saved.${note}`, `/admin/pages/${after.id}/edit`);
});

/** POST /admin/pages/:id/delete */
export const deletePage = asyncHandler(async (req, res) => {
  const page = await queryOne('SELECT id, title, is_system FROM pages WHERE id = $1', [req.params.id]);
  if (!page) throw new NotFoundError('Page');

  if (page.is_system) {
    return res.flashRedirect(
      'error',
      `"${page.title}" is linked from your storefront footer and cannot be deleted. Set it to Draft to hide it instead.`,
      '/admin/pages',
    );
  }

  await query('DELETE FROM pages WHERE id = $1', [page.id]);
  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  await recordAudit({
    user: req.user, action: 'delete', entityType: 'page',
    entityId: page.id, entityLabel: page.title, ip: req.ip,
  });

  return res.flashRedirect('success', `Page "${page.title}" deleted.`, '/admin/pages');
});

// ═════════════════════════════ navigation ══════════════════════════════════

const LOCATIONS = ['header', 'footer_quick_links', 'footer_support', 'footer_legal'];

/** GET /admin/navigation */
export const showNavigation = asyncHandler(async (_req, res) => {
  const items = await queryMany('SELECT * FROM navigation_items ORDER BY location, sort_order');

  const byLocation = LOCATIONS.map((location) => ({
    location,
    label: location.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    items: items.filter((item) => item.location === location),
  }));

  return renderPage(res, 'pages/content/navigation', {
    title: 'Navigation',
    subtitle: 'Header and footer menu links',
    byLocation,
    locations: LOCATIONS,
  });
});

/** POST /admin/navigation */
export const createNavItem = asyncHandler(async (req, res) => {
  const { location, label, url, sortOrder } = req.body;

  if (!LOCATIONS.includes(location)) {
    return res.flashRedirect('error', 'Choose a valid menu location.', '/admin/navigation');
  }
  if (!label?.trim() || !url?.trim()) {
    return res.flashRedirect('error', 'Both a label and a URL are required.', '/admin/navigation');
  }

  const item = await queryOne(
    `INSERT INTO navigation_items (location, label, url, sort_order, opens_new_tab, is_active)
     VALUES ($1,$2,$3,$4,$5,TRUE) RETURNING *`,
    [location, label.trim(), url.trim(), Number(sortOrder) || 0, checkbox(req.body.opensNewTab)],
  );

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  await recordAudit({
    user: req.user, action: 'create', entityType: 'navigation_item',
    entityId: item.id, entityLabel: `${item.location}: ${item.label}`, ip: req.ip,
  });

  return res.flashRedirect('success', `Link "${item.label}" added.`, '/admin/navigation');
});

/** POST /admin/navigation/:id */
export const updateNavItem = asyncHandler(async (req, res) => {
  const item = await queryOne(
    `UPDATE navigation_items
        SET label = $1, url = $2, sort_order = $3, opens_new_tab = $4, is_active = $5
      WHERE id = $6 RETURNING *`,
    [
      req.body.label?.trim(),
      req.body.url?.trim(),
      Number(req.body.sortOrder) || 0,
      checkbox(req.body.opensNewTab),
      checkbox(req.body.isActive),
      req.params.id,
    ],
  );
  if (!item) throw new NotFoundError('Navigation item');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  return res.flashRedirect('success', `Link "${item.label}" saved.`, '/admin/navigation');
});

/** POST /admin/navigation/:id/delete */
export const deleteNavItem = asyncHandler(async (req, res) => {
  const item = await queryOne('DELETE FROM navigation_items WHERE id = $1 RETURNING label', [req.params.id]);
  if (!item) throw new NotFoundError('Navigation item');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);

  await recordAudit({
    user: req.user, action: 'delete', entityType: 'navigation_item',
    entityLabel: item.label, ip: req.ip,
  });

  return res.flashRedirect('success', `Link "${item.label}" removed.`, '/admin/navigation');
});

// ═══════════════════════════════ FAQs ══════════════════════════════════════

/** GET /admin/faqs */
export const listFaqs = asyncHandler(async (_req, res) => {
  const faqs = await queryMany('SELECT * FROM faqs ORDER BY category, sort_order');
  const categories = [...new Set(faqs.map((faq) => faq.category))];

  return renderPage(res, 'pages/content/faqs', {
    title: 'FAQs',
    subtitle: `${faqs.length} question${faqs.length === 1 ? '' : 's'}`,
    faqs,
    categories,
  });
});

export const createFaq = asyncHandler(async (req, res) => {
  const { question, answer, category, sortOrder } = req.body;

  if (!question?.trim() || !answer?.trim()) {
    return res.flashRedirect('error', 'Both a question and an answer are required.', '/admin/faqs');
  }

  const faq = await queryOne(
    'INSERT INTO faqs (question, answer, category, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
    [question.trim(), answer.trim(), category?.trim() || 'General', Number(sortOrder) || 0],
  );

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  await recordAudit({ user: req.user, action: 'create', entityType: 'faq', entityId: faq.id, entityLabel: faq.question, ip: req.ip });

  return res.flashRedirect('success', 'FAQ added.', '/admin/faqs');
});

export const updateFaq = asyncHandler(async (req, res) => {
  const faq = await queryOne(
    'UPDATE faqs SET question = $1, answer = $2, category = $3, sort_order = $4, is_active = $5 WHERE id = $6 RETURNING *',
    [
      req.body.question?.trim(),
      req.body.answer?.trim(),
      req.body.category?.trim() || 'General',
      Number(req.body.sortOrder) || 0,
      checkbox(req.body.isActive),
      req.params.id,
    ],
  );
  if (!faq) throw new NotFoundError('FAQ');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  return res.flashRedirect('success', 'FAQ saved.', '/admin/faqs');
});

export const deleteFaq = asyncHandler(async (req, res) => {
  const faq = await queryOne('DELETE FROM faqs WHERE id = $1 RETURNING question', [req.params.id]);
  if (!faq) throw new NotFoundError('FAQ');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  return res.flashRedirect('success', 'FAQ deleted.', '/admin/faqs');
});

// ══════════════════════════ testimonials ═══════════════════════════════════

/** GET /admin/testimonials */
export const listTestimonials = asyncHandler(async (_req, res) => {
  const testimonials = await queryMany('SELECT * FROM testimonials ORDER BY sort_order');

  return renderPage(res, 'pages/content/testimonials', {
    title: 'Testimonials',
    subtitle: `${testimonials.length} customer quote${testimonials.length === 1 ? '' : 's'}`,
    testimonials,
  });
});

export const createTestimonial = asyncHandler(async (req, res) => {
  const { authorName, authorRole, quote, rating, sortOrder } = req.body;

  if (!authorName?.trim() || !quote?.trim()) {
    return res.flashRedirect('error', 'A name and a quote are required.', '/admin/testimonials');
  }

  const testimonial = await queryOne(
    `INSERT INTO testimonials (author_name, author_role, avatar_url, quote, rating, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [
      authorName.trim(),
      nullIfBlank(authorRole),
      nullIfBlank(req.body.avatarUrl),
      quote.trim(),
      Math.min(5, Math.max(1, Number(rating) || 5)),
      Number(sortOrder) || 0,
    ],
  );

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  await recordAudit({ user: req.user, action: 'create', entityType: 'testimonial', entityId: testimonial.id, entityLabel: testimonial.author_name, ip: req.ip });

  return res.flashRedirect('success', 'Testimonial added.', '/admin/testimonials');
});

export const updateTestimonial = asyncHandler(async (req, res) => {
  const testimonial = await queryOne(
    `UPDATE testimonials
        SET author_name = $1, author_role = $2, avatar_url = $3, quote = $4,
            rating = $5, sort_order = $6, is_active = $7
      WHERE id = $8 RETURNING *`,
    [
      req.body.authorName?.trim(),
      nullIfBlank(req.body.authorRole),
      nullIfBlank(req.body.avatarUrl),
      req.body.quote?.trim(),
      Math.min(5, Math.max(1, Number(req.body.rating) || 5)),
      Number(req.body.sortOrder) || 0,
      checkbox(req.body.isActive),
      req.params.id,
    ],
  );
  if (!testimonial) throw new NotFoundError('Testimonial');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  return res.flashRedirect('success', 'Testimonial saved.', '/admin/testimonials');
});

export const deleteTestimonial = asyncHandler(async (req, res) => {
  const testimonial = await queryOne('DELETE FROM testimonials WHERE id = $1 RETURNING author_name', [req.params.id]);
  if (!testimonial) throw new NotFoundError('Testimonial');

  contentService.invalidateContentCache();
  revalidateStorefront(['content']);
  return res.flashRedirect('success', 'Testimonial deleted.', '/admin/testimonials');
});

export default {
  showContentBlocks, updateContentBlocks,
  showSettings, updateSettings,
  listPages, showPageForm, createPage, updatePage, deletePage,
  showNavigation, createNavItem, updateNavItem, deleteNavItem,
  listFaqs, createFaq, updateFaq, deleteFaq,
  listTestimonials, createTestimonial, updateTestimonial, deleteTestimonial,
};
