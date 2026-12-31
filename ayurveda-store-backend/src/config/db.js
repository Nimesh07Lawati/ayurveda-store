/**
 * PostgreSQL access layer.
 *
 * The whole application shares a single `pg.Pool`. Queries are always
 * parameterised ($1, $2, ...) — no SQL string is ever built by concatenating
 * user input — which is what keeps the API safe from injection.
 *
 * Three entry points:
 *   query(text, params)      one-off statement on a pooled connection
 *   withTransaction(fn)       BEGIN / COMMIT / ROLLBACK around a callback
 *   getClient()               a raw checked-out client (remember to release)
 */
import pg from 'pg';
import env from './env.js';
import logger from '../utils/logger.js';

const { Pool, types } = pg;

// node-postgres returns NUMERIC as a string to avoid float precision loss.
// Money in this schema is NUMERIC(10,2) and always well within IEEE-754
// exact-integer range once scaled, so parsing to Number keeps JSON payloads
// numeric (the frontend does arithmetic on prices) without risking drift.
types.setTypeParser(types.builtins.NUMERIC, (value) => (value === null ? null : Number.parseFloat(value)));
types.setTypeParser(types.builtins.INT8, (value) => (value === null ? null : Number.parseInt(value, 10)));

const poolConfig = env.db.connectionString
  ? { connectionString: env.db.connectionString, ssl: env.db.ssl }
  : {
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      ssl: env.db.ssl,
    };

export const pool = new Pool({
  ...poolConfig,
  max: env.db.maxPoolSize,
  idleTimeoutMillis: env.db.idleTimeoutMillis,
  connectionTimeoutMillis: env.db.connectionTimeoutMillis,
  application_name: 'ayurveda-store-backend',
});

pool.on('error', (error) => {
  // Fired for idle clients dropped by the server; never let it crash the app.
  logger.error('Unexpected PostgreSQL client error', { message: error.message });
});

/** Threshold (ms) above which a statement is logged as slow. */
const SLOW_QUERY_MS = 300;

/**
 * Run a single parameterised statement.
 *
 * @param {string} text SQL with $1-style placeholders.
 * @param {unknown[]} [params] Values bound to the placeholders.
 * @returns {Promise<import('pg').QueryResult>}
 */
export async function query(text, params = []) {
  const startedAt = process.hrtime.bigint();
  try {
    const result = await pool.query(text, params);
    const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
    if (ms > SLOW_QUERY_MS) {
      logger.warn('Slow query', { ms: Math.round(ms), sql: text.replace(/\s+/g, ' ').trim().slice(0, 160) });
    }
    return result;
  } catch (error) {
    logger.error('Query failed', {
      message: error.message,
      code: error.code,
      sql: text.replace(/\s+/g, ' ').trim().slice(0, 240),
    });
    throw error;
  }
}

/** Convenience: first row of a result, or null. */
export async function queryOne(text, params = []) {
  const { rows } = await query(text, params);
  return rows[0] ?? null;
}

/** Convenience: all rows of a result. */
export async function queryMany(text, params = []) {
  const { rows } = await query(text, params);
  return rows;
}

/** Check out a client from the pool. The caller must call `client.release()`. */
export function getClient() {
  return pool.connect();
}

/**
 * Execute `fn` inside a transaction.
 *
 * The callback receives a client whose `query` method is bound, so the body
 * reads the same as non-transactional code. Any throw rolls back; a clean
 * return commits. Used by checkout, where reserving stock and writing the
 * order must either both happen or neither.
 *
 * @template T
 * @param {(client: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      logger.error('Rollback failed', { message: rollbackError.message });
    }
    throw error;
  } finally {
    client.release();
  }
}

/** Verify the database is reachable; called once during boot. */
export async function assertDatabaseConnection() {
  const row = await queryOne('SELECT current_database() AS db, version() AS version');
  logger.info('Connected to PostgreSQL', {
    database: row.db,
    version: row.version.split(',')[0],
  });
  return row;
}

/** Close the pool during graceful shutdown. */
export async function closePool() {
  await pool.end();
  logger.info('PostgreSQL pool closed');
}

export default { pool, query, queryOne, queryMany, getClient, withTransaction, closePool };
