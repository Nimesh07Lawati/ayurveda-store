/**
 * /api/v1/contact  and  /api/v1/newsletter
 *
 * The only unauthenticated write endpoints in the API, so both sit behind
 * `writeLimiter` (20/hour per IP) — the realistic threat here is form spam
 * rather than account compromise.
 */
import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { sendCreated, sendSuccess } from '../../utils/response.js';
import { validate } from '../../middleware/validate.js';
import { writeLimiter } from '../../middleware/rate-limit.js';
import { emailField, phoneField } from '../auth/auth.schema.js';
import logger from '../../utils/logger.js';

const router = Router();

/** Mirrors the fields on the storefront's contact form. */
const contactSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().max(80).default(''),
  email: emailField,
  phone: phoneField.optional(),
  subject: z.string().trim().max(150).default('General enquiry'),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(5000),
  // Honeypot: a hidden field real users never fill in. Bots that fill every
  // input get a 201 so they believe they succeeded, but nothing is stored.
  website: z.string().max(0).optional(),
});

/** POST /api/v1/contact */
router.post(
  '/',
  writeLimiter,
  validate({ body: contactSchema }),
  asyncHandler(async (req, res) => {
    const { website, ...payload } = req.body;

    if (website) {
      logger.warn('Contact form honeypot triggered', { ip: req.ip });
      return sendCreated(res, { message: 'Thanks for reaching out! We will reply within 24 hours.' });
    }

    const message = await queryOne(
      `INSERT INTO contact_messages (first_name, last_name, email, phone, subject, message, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, created_at`,
      [
        payload.firstName,
        payload.lastName,
        payload.email,
        payload.phone ?? null,
        payload.subject,
        payload.message,
        req.ip,
      ],
    );

    logger.info('Contact message received', { messageId: message.id });

    return sendCreated(res, {
      id: message.id,
      message: 'Thanks for reaching out! We will reply within 24 hours.',
    });
  }),
);

export default router;

/** Newsletter sign-up, mounted separately at /api/v1/newsletter. */
export const newsletterRouter = Router();

const subscribeSchema = z.object({
  email: emailField,
  name: z.string().trim().max(120).optional(),
  source: z.string().trim().max(40).default('footer'),
});

/**
 * POST /api/v1/newsletter/subscribe
 *
 * Idempotent: re-subscribing an existing address revives it rather than
 * erroring, so the form never shows "already subscribed" as a failure.
 */
newsletterRouter.post(
  '/subscribe',
  writeLimiter,
  validate({ body: subscribeSchema }),
  asyncHandler(async (req, res) => {
    const { email, name, source } = req.body;

    await query(
      `INSERT INTO newsletter_subscribers (email, name, source)
       VALUES ($1, $2, $3)
       ON CONFLICT (lower(email))
       DO UPDATE SET is_subscribed = TRUE, unsubscribed_at = NULL,
                     name = COALESCE(EXCLUDED.name, newsletter_subscribers.name)`,
      [email, name ?? null, source],
    );

    return sendCreated(res, { message: "You're subscribed. Welcome to the AyurVeda circle!" });
  }),
);

/** POST /api/v1/newsletter/unsubscribe */
newsletterRouter.post(
  '/unsubscribe',
  writeLimiter,
  validate({ body: z.object({ email: emailField }) }),
  asyncHandler(async (req, res) => {
    await query(
      `UPDATE newsletter_subscribers
          SET is_subscribed = FALSE, unsubscribed_at = now()
        WHERE lower(email) = lower($1)`,
      [req.body.email],
    );
    // Deliberately the same response whether or not the address was on the
    // list, so the endpoint cannot be used to test for subscribers.
    return sendSuccess(res, { message: 'You have been unsubscribed.' });
  }),
);
