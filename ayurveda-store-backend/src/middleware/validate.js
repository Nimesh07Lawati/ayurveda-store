/**
 * Request validation via Zod schemas.
 *
 * `validate({ body, query, params })` returns a middleware that parses each
 * named part of the request and *replaces* it with the parsed result. That
 * matters: downstream handlers then work with coerced, trimmed, defaulted
 * values and never need to re-check types. A failure becomes a 422 whose
 * `details` lists each offending field.
 */
import { ZodError } from 'zod';
import { ValidationError } from '../utils/errors.js';

/** Flatten a ZodError into `[{ field, message }]`. */
function formatIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message,
    code: issue.code,
  }));
}

/**
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      for (const part of ['params', 'query', 'body']) {
        const schema = schemas[part];
        if (!schema) continue;
        const parsed = schema.parse(req[part] ?? {});
        // Express 5 exposes `req.query` via a getter, so assign onto a
        // separate property the handlers read instead of mutating it.
        if (part === 'query') {
          req.validatedQuery = parsed;
        } else {
          req[part] = parsed;
        }
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new ValidationError('Request validation failed', formatIssues(error)));
        return;
      }
      next(error);
    }
  };
}

/**
 * Parse a body against a schema outside of the middleware chain — used by the
 * CMS controllers, which need to re-render a form with the submitted values
 * when validation fails rather than emitting a JSON error.
 *
 * @returns {{ ok: true, data: unknown } | { ok: false, errors: Record<string,string> }}
 */
export function safeParseForm(schema, payload) {
  const result = schema.safeParse(payload);
  if (result.success) return { ok: true, data: result.data };

  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || '(root)';
    if (!errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}

export default validate;
