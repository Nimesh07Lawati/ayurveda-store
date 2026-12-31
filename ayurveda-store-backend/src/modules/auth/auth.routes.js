/**
 * /api/v1/auth
 */
import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rate-limit.js';
import * as controller from './auth.controller.js';
import { registerSchema, loginSchema, changePasswordSchema, updateProfileSchema } from './auth.schema.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), controller.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), controller.login);
router.post('/refresh', controller.refresh);
router.post('/logout', controller.logout);

router.use(requireAuth);
router.get('/me', controller.me);
router.patch('/me', validate({ body: updateProfileSchema }), controller.updateMe);
router.post('/change-password', validate({ body: changePasswordSchema }), controller.changePassword);
router.post('/logout-all', controller.logoutEverywhere);

export default router;
