/**
 * Error taxonomy.
 *
 * Anything thrown deliberately by application code is an `AppError`. The
 * central error handler reads `statusCode` / `code` / `details` off it to
 * build the HTTP response, so route handlers never have to format an error
 * body themselves. Anything that is *not* an AppError is treated as an
 * unexpected bug: logged with its stack, reported to the client as a plain
 * 500 with no internals leaked.
 */
export class AppError extends Error {
  /**
   * @param {string} message  Human readable, safe to show to the client.
   * @param {number} statusCode  HTTP status to respond with.
   * @param {string} code  Stable machine-readable code for API consumers.
   * @param {unknown} [details]  Optional extra payload (e.g. field errors).
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, new.target);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details) {
    super(message, 400, 'BAD_REQUEST', details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details) {
    super(message, 422, 'VALIDATION_ERROR', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do that') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource already exists', details) {
    super(message, 409, 'CONFLICT', details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please slow down') {
    super(message, 429, 'RATE_LIMITED');
  }
}
