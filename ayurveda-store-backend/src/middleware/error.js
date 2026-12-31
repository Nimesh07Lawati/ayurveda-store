/**
 * Central error handling.
 *
 * `notFoundHandler` runs after all routes and converts an unmatched path into
 * a NotFoundError, so 404s travel the same pipeline as every other failure.
 *
 * `errorHandler` is the single place that turns an exception into a response.
 * It distinguishes three cases:
 *   1. AppError          -> trusted status/code/message, sent as-is.
 *   2. Known pg error    -> mapped to a friendly 409/400 (unique violation,
 *                           FK violation, bad UUID text, ...).
 *   3. Anything else     -> logged with stack, reported as an opaque 500.
 */
import env from '../config/env.js';
import logger from '../utils/logger.js';
import { AppError, NotFoundError } from '../utils/errors.js';
import { sendError } from '../utils/response.js';

/** PostgreSQL SQLSTATE codes we translate into client-facing errors. */
const PG_ERRORS = {
  '23505': { status: 409, code: 'DUPLICATE_VALUE', message: 'That value is already taken.' },
  '23503': { status: 409, code: 'REFERENCE_IN_USE', message: 'That record is referenced by other data.' },
  '23502': { status: 400, code: 'MISSING_REQUIRED_FIELD', message: 'A required field was missing.' },
  '23514': { status: 400, code: 'CONSTRAINT_VIOLATION', message: 'A value failed a database constraint.' },
  '22P02': { status: 400, code: 'INVALID_INPUT_SYNTAX', message: 'A value had the wrong format.' },
  '22003': { status: 400, code: 'NUMERIC_OUT_OF_RANGE', message: 'A numeric value was out of range.' },
};

export function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
}

/* eslint-disable-next-line no-unused-vars -- Express identifies the error
   handler by its four-parameter signature; `next` must stay declared. */
export function errorHandler(error, req, res, next) {
  const requestInfo = {
    method: req.method,
    path: req.originalUrl,
    requestId: req.id,
    userId: req.user?.id ?? null,
  };

  // 1. Deliberate application errors.
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error(error.message, { ...requestInfo, stack: error.stack });
    } else {
      logger.warn(error.message, { ...requestInfo, code: error.code });
    }
    return sendError(res, {
      status: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }

  // 2. Recognised database errors.
  const mapped = error.code && PG_ERRORS[error.code];
  if (mapped) {
    logger.warn('Database constraint error', {
      ...requestInfo,
      pgCode: error.code,
      detail: error.detail,
      constraint: error.constraint,
    });
    return sendError(res, {
      status: mapped.status,
      code: mapped.code,
      message: mapped.message,
      details: env.isProduction ? undefined : { constraint: error.constraint, detail: error.detail },
    });
  }

  // 3. Multer upload failures carry their own codes.
  if (error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? `File is larger than the ${Math.round(env.uploads.maxBytes / 1024 / 1024)} MB limit.`
        : `Upload rejected: ${error.message}`;
    logger.warn('Upload error', { ...requestInfo, code: error.code });
    return sendError(res, { status: 400, code: 'UPLOAD_ERROR', message });
  }

  // 4. Unknown: a bug. Log everything, reveal nothing.
  logger.error('Unhandled error', { ...requestInfo, message: error.message, stack: error.stack });
  return sendError(res, {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong on our end. Please try again.',
    details: env.isProduction ? undefined : { message: error.message },
  });
}

export default { notFoundHandler, errorHandler };
