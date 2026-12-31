/**
 * API surface.
 *
 * Every public endpoint is mounted here under a single version prefix, so the
 * whole contract is readable in one screen. Admin/CMS routes are *not* part of
 * this router — they are mounted separately at /admin in app.js, because they
 * render HTML and use cookie sessions rather than bearer tokens.
 */
import { Router } from 'express';
import env from './config/env.js';
import { queryOne } from './config/db.js';
import asyncHandler from './utils/async-handler.js';
import { sendSuccess } from './utils/response.js';

import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import categoryRoutes from './modules/categories/category.routes.js';
import productRoutes from './modules/products/product.routes.js';
import cartRoutes from './modules/cart/cart.routes.js';
import orderRoutes from './modules/orders/order.routes.js';
import blogRoutes from './modules/blog/blog.routes.js';
import contentRoutes from './modules/content/content.routes.js';
import contactRoutes, { newsletterRouter } from './modules/contact/contact.routes.js';

const router = Router();

/**
 * GET /api/v1/health
 *
 * Reports database reachability as well as process liveness, because a server
 * that cannot reach PostgreSQL is not actually healthy — a load balancer
 * should take it out of rotation.
 */
router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    let database = 'up';
    try {
      await queryOne('SELECT 1');
    } catch {
      database = 'down';
    }

    const body = {
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };

    return sendSuccess(res, body, { status: database === 'up' ? 200 : 503 });
  }),
);

/** GET /api/v1 — a discoverable index of the API. */
router.get('/', (_req, res) =>
  sendSuccess(res, {
    name: 'AyurVeda Store API',
    version: 'v1',
    documentation: `${env.apiUrl}/docs`,
    endpoints: {
      auth: '/api/v1/auth',
      users: '/api/v1/users',
      categories: '/api/v1/categories',
      products: '/api/v1/products',
      cart: '/api/v1/cart',
      orders: '/api/v1/orders',
      blog: '/api/v1/blog',
      content: '/api/v1/content',
      contact: '/api/v1/contact',
      newsletter: '/api/v1/newsletter',
    },
  }),
);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/blog', blogRoutes);
router.use('/content', contentRoutes);
router.use('/contact', contactRoutes);
router.use('/newsletter', newsletterRouter);

export default router;
