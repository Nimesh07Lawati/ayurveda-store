/**
 * CMS routing.
 *
 * Mounted at /admin by app.js. Unlike the JSON API this router renders HTML
 * and authenticates with a cookie session, which is why it needs CSRF
 * protection and flash messages that the API does not.
 *
 * Middleware order:
 *   flash   -> read any pending message before a handler overwrites it
 *   csrf    -> mint/expose the token (needed by the login form itself)
 *   session -> everything after this point requires a signed-in staff user
 *   verify  -> CSRF check on every state-changing request
 */
import { Router } from 'express';
import { requireAdminSession, requireAdminSessionRole } from '../../middleware/auth.js';
import { csrfToken, verifyCsrf } from '../../middleware/csrf.js';
import flashMiddleware from '../../middleware/flash.js';
import { authLimiter } from '../../middleware/rate-limit.js';
import { verifyAdminSession } from '../auth/token.service.js';
import env from '../../config/env.js';
import { queryOne } from '../../config/db.js';

import * as adminAuth from './auth.admin.js';
import * as dashboard from './dashboard.admin.js';
import * as products from './products.admin.js';
import * as categories from './categories.admin.js';
import * as orders from './orders.admin.js';
import * as content from './content.admin.js';
import * as blog from './blog.admin.js';
import * as store from './store.admin.js';

const router = Router();

router.use(flashMiddleware);
router.use(csrfToken);

/**
 * Soft session read for the login page only.
 *
 * `requireAdminSession` redirects when there is no session, which would loop
 * on /admin/login itself. This resolves the user if present and simply
 * continues otherwise, so the login page can redirect an already-signed-in
 * admin straight to the dashboard.
 */
async function attachUserIfPresent(req, res, next) {
  try {
    const token = req.cookies?.[env.auth.adminCookieName];
    const payload = token ? verifyAdminSession(token) : null;
    if (payload) {
      const user = await queryOne(
        'SELECT id, email, first_name, last_name, role FROM users WHERE id = $1 AND is_active',
        [payload.sub],
      );
      if (user && ['staff', 'admin'].includes(user.role)) {
        req.user = user;
        res.locals.currentUser = user;
      }
    }
  } catch {
    // A bad cookie just means "not signed in" here.
  }
  next();
}

// ── Public (unauthenticated) CMS routes ──────────────────────────────────────
router.get('/login', attachUserIfPresent, adminAuth.showLogin);
router.post('/login', authLimiter, verifyCsrf, adminAuth.handleLogin);

// ── Everything below requires a staff session ────────────────────────────────
router.use(requireAdminSession);
router.use(verifyCsrf);

router.post('/logout', adminAuth.handleLogout);

router.get('/', dashboard.showDashboard);

// ── Catalogue ────────────────────────────────────────────────────────────────
router.get('/products', products.listProducts);
router.get('/products/new', products.showCreateForm);
router.post('/products', products.createProduct);
router.get('/products/:id/edit', products.showEditForm);
router.post('/products/:id', products.updateProduct);
router.post('/products/:id/delete', products.deleteProduct);
router.post('/products/:id/toggle', products.toggleActive);
router.post('/products/:id/stock', products.adjustStock);
router.post('/products/:id/images', products.uploadImages);
router.post('/products/:id/images/:imageId/delete', products.deleteImage);

router.get('/categories', categories.listCategories);
router.get('/categories/new', categories.showCreateForm);
router.post('/categories', categories.createCategory);
router.get('/categories/:id/edit', categories.showEditForm);
router.post('/categories/:id', categories.updateCategory);
router.post('/categories/:id/delete', categories.deleteCategory);

router.get('/coupons', store.listCoupons);
router.get('/coupons/new', store.showCouponForm);
router.post('/coupons', store.createCoupon);
router.get('/coupons/:id/edit', store.showCouponForm);
router.post('/coupons/:id', store.updateCoupon);
router.post('/coupons/:id/delete', store.deleteCoupon);

// ── Sales ────────────────────────────────────────────────────────────────────
router.get('/orders', orders.listOrders);
router.get('/orders/:id', orders.showOrder);
router.post('/orders/:id/status', orders.updateStatus);
router.post('/orders/:id/payment', orders.updatePayment);
router.post('/orders/:id/tracking', orders.updateTracking);
router.post('/orders/:id/note', orders.updateNote);

router.get('/reviews', store.listReviews);
router.post('/reviews/:id/approve', store.approveReview);
router.post('/reviews/:id/reject', store.rejectReview);
router.post('/reviews/:id/reply', store.replyReview);
router.post('/reviews/:id/delete', store.deleteReview);

// ── Content ──────────────────────────────────────────────────────────────────
router.get('/content', content.showContentBlocks);
router.post('/content', content.updateContentBlocks);

router.get('/pages', content.listPages);
router.get('/pages/new', content.showPageForm);
router.post('/pages', content.createPage);
router.get('/pages/:id/edit', content.showPageForm);
router.post('/pages/:id', content.updatePage);
router.post('/pages/:id/delete', content.deletePage);

router.get('/navigation', content.showNavigation);
router.post('/navigation', content.createNavItem);
router.post('/navigation/:id', content.updateNavItem);
router.post('/navigation/:id/delete', content.deleteNavItem);

router.get('/faqs', content.listFaqs);
router.post('/faqs', content.createFaq);
router.post('/faqs/:id', content.updateFaq);
router.post('/faqs/:id/delete', content.deleteFaq);

router.get('/testimonials', content.listTestimonials);
router.post('/testimonials', content.createTestimonial);
router.post('/testimonials/:id', content.updateTestimonial);
router.post('/testimonials/:id/delete', content.deleteTestimonial);

router.get('/blog', blog.listPosts);
router.get('/blog/new', blog.showPostForm);
router.post('/blog', blog.createPost);
router.get('/blog/:id/edit', blog.showPostForm);
router.post('/blog/:id', blog.updatePost);
router.post('/blog/:id/delete', blog.deletePost);
router.post('/blog-categories', blog.createCategory);
router.post('/blog-categories/:id/delete', blog.deleteCategory);

router.get('/media', store.listMedia);
router.post('/media', store.uploadMedia);
router.post('/media/:id/delete', store.deleteMedia);

// ── Store operations ─────────────────────────────────────────────────────────
router.get('/messages', store.listMessages);
router.get('/messages/:id', store.showMessage);
router.post('/messages/:id/read', store.markMessageRead);
router.post('/messages/:id/archive', store.archiveMessage);
router.post('/messages/:id/delete', store.deleteMessage);

router.get('/subscribers', store.listSubscribers);
router.post('/subscribers/:id/delete', store.deleteSubscriber);

router.get('/settings', content.showSettings);
router.post('/settings', content.updateSettings);

// ── Administration (full admins only) ────────────────────────────────────────
router.get('/users', requireAdminSessionRole('admin'), store.listUsers);
router.post('/users', requireAdminSessionRole('admin'), store.createUser);
router.post('/users/:id/role', requireAdminSessionRole('admin'), store.updateUserRole);
router.post('/users/:id/toggle', requireAdminSessionRole('admin'), store.toggleUserActive);

router.get('/audit', requireAdminSessionRole('admin'), store.listAuditLog);

export default router;
