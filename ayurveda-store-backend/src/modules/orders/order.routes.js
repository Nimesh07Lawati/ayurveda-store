/**
 * /api/v1/orders
 *
 * Checkout is open to guests (optionalAuth); order history requires a login.
 */
import { Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../utils/async-handler.js';
import { sendSuccess, sendCreated } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { BadRequestError } from '../../utils/errors.js';
import { emailField, phoneField } from '../auth/auth.schema.js';
import * as orderService from './order.service.js';
import { cartFor } from '../cart/cart.controller.js';
import { getCartDetail } from '../cart/cart.service.js';

const router = Router();

const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: emailField,
  phone: phoneField,
  line1: z.string().trim().min(3, 'Address is required').max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1, 'City is required').max(100),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().trim().max(100).default('Nepal'),
  paymentMethod: z.enum(['cod', 'esewa', 'khalti', 'card', 'bank_transfer']).default('cod'),
  note: z.string().trim().max(1000).optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/**
 * POST /api/v1/orders/checkout
 *
 * Reads the caller's cart, then hands it to the transactional `placeOrder`.
 * No prices or totals are accepted from the request body.
 */
router.post(
  '/checkout',
  optionalAuth,
  validate({ body: checkoutSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartFor(req, res, { create: false });
    if (!cart) throw new BadRequestError('Your cart is empty.');

    // Surface blocking problems (out of stock, delisted item) before the
    // transaction starts, so the customer gets the specific reason.
    const detail = await getCartDetail(cart);
    if (detail.items.length === 0) throw new BadRequestError('Your cart is empty.');
    if (detail.issues.length > 0) throw new BadRequestError(detail.issues.join(' '));

    const order = await orderService.placeOrder({
      cart,
      userId: req.user?.id ?? null,
      checkout: req.body,
    });

    return sendCreated(res, { order }, `/api/v1/orders/${order.id}`);
  }),
);

/**
 * POST /api/v1/orders/track
 *
 * Guest order lookup: requires both the order number and the email it was
 * placed with, so an order number alone leaks nothing.
 */
router.post(
  '/track',
  validate({
    body: z.object({
      orderNumber: z.string().trim().min(5).max(40),
      email: emailField,
    }),
  }),
  asyncHandler(async (req, res) => {
    const order = await orderService.getOrderByNumber(req.body.orderNumber, req.body.email);
    return sendSuccess(res, order);
  }),
);

router.use(requireAuth);

/** GET /api/v1/orders — the signed-in customer's history. */
router.get(
  '/',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const { orders, meta } = await orderService.listUserOrders(req.user.id, req.validatedQuery);
    return sendSuccess(res, orders, { meta });
  }),
);

/** GET /api/v1/orders/:id */
router.get(
  '/:id',
  validate({ params: z.object({ id: z.string().uuid('Invalid order id') }) }),
  asyncHandler(async (req, res) => {
    const order = await orderService.getOrder(req.params.id, {
      userId: req.user.id,
      isStaff: ['staff', 'admin'].includes(req.user.role),
    });
    return sendSuccess(res, order);
  }),
);

/** POST /api/v1/orders/:id/cancel — customers may cancel before dispatch. */
router.post(
  '/:id/cancel',
  validate({
    params: z.object({ id: z.string().uuid('Invalid order id') }),
    body: z.object({ reason: z.string().trim().max(500).optional() }),
  }),
  asyncHandler(async (req, res) => {
    // Ownership check first: getOrder throws 403 for someone else's order.
    await orderService.getOrder(req.params.id, { userId: req.user.id });
    const order = await orderService.updateOrderStatus(req.params.id, 'cancelled', {
      note: req.body.reason ?? 'Cancelled by customer',
      changedBy: req.user.id,
    });
    return sendSuccess(res, order);
  }),
);

export default router;
