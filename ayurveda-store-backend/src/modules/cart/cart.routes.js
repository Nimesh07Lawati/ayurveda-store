/**
 * /api/v1/cart
 *
 * Every route uses `optionalAuth`: the cart belongs to a user when one is
 * signed in and to a cookie-identified guest otherwise.
 */
import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { optionalAuth } from '../../middleware/auth.js';
import * as controller from './cart.controller.js';

const router = Router();

const uuidParam = (name) => z.object({ [name]: z.string().uuid('Invalid id') });

const addItemSchema = z.object({
  productId: z.string().uuid('A valid productId is required'),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
});

const quantitySchema = z.object({
  quantity: z.coerce.number().int().min(0).max(999),
});

const couponSchema = z.object({
  code: z.string().trim().min(1, 'Enter a coupon code').max(40),
});

router.use(optionalAuth);

router.get('/', controller.getCart);
router.delete('/', controller.clearCart);

router.post('/items', validate({ body: addItemSchema }), controller.addItem);
router.patch('/items/:itemId', validate({ params: uuidParam('itemId'), body: quantitySchema }), controller.updateItem);
router.delete('/items/:itemId', validate({ params: uuidParam('itemId') }), controller.removeItem);

router.post('/coupon', validate({ body: couponSchema }), controller.applyCoupon);
router.delete('/coupon', controller.removeCoupon);

export default router;
