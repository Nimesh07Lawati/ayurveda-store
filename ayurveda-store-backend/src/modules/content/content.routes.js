/**
 * /api/v1/content  (public, read-only)
 *
 * The storefront's window onto everything the admin edits in the CMS.
 */
import { Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import * as contentService from './content.service.js';

const router = Router();

const slugParam = z.object({
  slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Invalid slug'),
});

/** GET /api/v1/content/bootstrap — header, footer, settings in one call. */
router.get(
  '/bootstrap',
  asyncHandler(async (_req, res) => sendSuccess(res, await contentService.getSiteBootstrap())),
);

/** GET /api/v1/content/settings */
router.get(
  '/settings',
  asyncHandler(async (_req, res) => sendSuccess(res, await contentService.getPublicSettings())),
);

/** GET /api/v1/content/navigation */
router.get(
  '/navigation',
  asyncHandler(async (_req, res) => sendSuccess(res, await contentService.getNavigation())),
);

/** GET /api/v1/content/blocks/:page */
router.get(
  '/blocks/:page',
  validate({ params: z.object({ page: z.string().trim().min(1).max(60) }) }),
  asyncHandler(async (req, res) => sendSuccess(res, await contentService.getPageBlocks(req.params.page))),
);

/** GET /api/v1/content/pages */
router.get('/pages', asyncHandler(async (_req, res) => sendSuccess(res, await contentService.listPages())));

/** GET /api/v1/content/pages/:slug */
router.get(
  '/pages/:slug',
  validate({ params: slugParam }),
  asyncHandler(async (req, res) => sendSuccess(res, await contentService.getPage(req.params.slug))),
);

/** GET /api/v1/content/faqs */
router.get('/faqs', asyncHandler(async (_req, res) => sendSuccess(res, await contentService.getFaqs())));

/** GET /api/v1/content/testimonials */
router.get(
  '/testimonials',
  asyncHandler(async (_req, res) => sendSuccess(res, await contentService.getTestimonials())),
);

export default router;
