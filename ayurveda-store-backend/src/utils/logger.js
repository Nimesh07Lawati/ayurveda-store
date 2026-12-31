/**
 * Minimal structured logger.
 *
 * Development gets short, readable lines; production emits one JSON object
 * per line so a log shipper (CloudWatch, Loki, Datadog...) can parse it
 * without a custom grok pattern.
 */
import env from '../config/env.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const threshold = LEVELS[process.env.LOG_LEVEL] ?? (env.isProduction ? LEVELS.info : LEVELS.debug);

function emit(level, message, meta) {
  if (LEVELS[level] > threshold) return;

  if (env.isProduction) {
    const line = { ts: new Date().toISOString(), level, message, ...meta };
    process.stdout.write(`${JSON.stringify(line)}\n`);
    return;
  }

  const stamp = new Date().toISOString().slice(11, 23);
  const tail = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  const sink = level === 'error' || level === 'warn' ? console.error : console.log;
  sink(`${stamp} ${level.toUpperCase().padEnd(5)} ${message}${tail}`);
}

const logger = {
  error: (message, meta) => emit('error', message, meta),
  warn: (message, meta) => emit('warn', message, meta),
  info: (message, meta) => emit('info', message, meta),
  debug: (message, meta) => emit('debug', message, meta),
};

export default logger;
