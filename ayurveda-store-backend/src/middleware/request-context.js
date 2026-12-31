/**
 * Per-request context.
 *
 * Assigns each request a short id, echoed back in the `X-Request-Id` header
 * and included in every log line for that request. When a user reports "it
 * failed at 14:32", that id is what makes the matching stack trace findable.
 */
import crypto from 'node:crypto';

export function requestContext(req, res, next) {
  req.id = req.get('x-request-id') ?? crypto.randomBytes(8).toString('hex');
  res.setHeader('X-Request-Id', req.id);
  req.startedAt = Date.now();
  next();
}

export default requestContext;
