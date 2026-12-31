/**
 * snake_case (database) <-> camelCase (JSON) conversion.
 *
 * The schema uses snake_case because that is idiomatic SQL; the frontend
 * expects camelCase because that is idiomatic JavaScript. Rather than
 * aliasing every column in every SELECT, rows are converted at the
 * serialisation boundary.
 */

const toCamelKey = (key) => key.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
const toSnakeKey = (key) => key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);

function convert(value, mapKey) {
  if (Array.isArray(value)) return value.map((item) => convert(item, mapKey));
  if (value instanceof Date) return value;
  if (value === null || typeof value !== 'object') return value;

  const output = {};
  for (const [key, inner] of Object.entries(value)) {
    output[mapKey(key)] = convert(inner, mapKey);
  }
  return output;
}

/** Deeply convert object/array keys to camelCase. */
export const camelize = (value) => convert(value, toCamelKey);

/** Deeply convert object/array keys to snake_case. */
export const snakeize = (value) => convert(value, toSnakeKey);

export default { camelize, snakeize };
