/**
 * Uniform response envelope.
 *
 * Every JSON response the API produces has the same outer shape, so clients
 * can branch on `success` without knowing the endpoint:
 *
 *   { "success": true,  "data": <payload>, "meta": <optional> }
 *   { "success": false, "error": { "code", "message", "details" } }
 */
import { camelize } from './case.js';

/**
 * @param {import('express').Response} res
 * @param {unknown} data Payload; keys are camelised before sending.
 * @param {object} [options]
 * @param {number} [options.status=200]
 * @param {object} [options.meta] Pagination or other envelope metadata.
 */
export function sendSuccess(res, data, { status = 200, meta } = {}) {
  const body = { success: true, data: camelize(data) };
  if (meta) body.meta = camelize(meta);
  return res.status(status).json(body);
}

/** 201 with a `Location` header when the created resource is addressable. */
export function sendCreated(res, data, location) {
  if (location) res.location(location);
  return sendSuccess(res, data, { status: 201 });
}

/** 204, used for deletes and other no-content mutations. */
export function sendNoContent(res) {
  return res.status(204).end();
}

/**
 * @param {import('express').Response} res
 * @param {object} error
 * @param {number} [error.status=500]
 * @param {string} [error.code='INTERNAL_ERROR']
 * @param {string} error.message
 * @param {unknown} [error.details]
 */
export function sendError(res, { status = 500, code = 'INTERNAL_ERROR', message, details }) {
  const body = { success: false, error: { code, message } };
  if (details !== undefined) body.error.details = details;
  return res.status(status).json(body);
}

export default { sendSuccess, sendCreated, sendNoContent, sendError };
