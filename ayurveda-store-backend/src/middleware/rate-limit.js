/**
 * Rate limiters.
 *
 * Three tiers, because the cost of abuse differs sharply by endpoint:
 *   apiLimiter    — broad ceiling on the whole API.
 *   authLimiter   — tight, keyed on email+IP, to blunt credential stuffing.
 *   writeLimiter  — for unauthenticated writes (contact form, newsletter)
 *                   where the cost is spam rather than account takeover.
 */
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import env from '../config/env.js';
import { sendError } from '../utils/response.js';

const handler = (_req, res) =>
  sendError(res, {
    status: 429,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please wait a moment and try again.',
  });

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
  // Local development hammers the API during testing; don't fight it.
  skip: () => env.isDevelopment && process.env.DISABLE_RATE_LIMIT === 'true',
};

export const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
});

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  // Key on the submitted email *and* the IP: a shared office NAT should not
  // lock everyone out because one person fat-fingered a password, and an
  // attacker rotating IPs should still be throttled per account.
  // `ipKeyGenerator` normalises IPv6 prefixes correctly.
  keyGenerator: (req) => `${String(req.body?.email ?? '').toLowerCase()}|${ipKeyGenerator(req.ip)}`,
  skipSuccessfulRequests: true,
});

export const writeLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
});

export default { apiLimiter, authLimiter, writeLimiter };
