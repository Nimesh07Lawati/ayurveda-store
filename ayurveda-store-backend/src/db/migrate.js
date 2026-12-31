/**
 * SQL migration runner.
 *
 * Migrations are plain `.sql` files in `src/db/migrations/`, applied in
 * filename order. Each one runs inside a single transaction together with the
 * INSERT that records it in `schema_migrations`, so a migration either applies
 * completely or not at all — there is no half-migrated state to untangle.
 *
 * A checksum of each file is stored. If a file that has already been applied
 * is later edited, the runner refuses to continue: silently diverging
 * environments is far worse than a loud failure.
 *
 * Usage:
 *   node src/db/migrate.js up       apply all pending migrations
 *   node src/db/migrate.js status   list applied / pending
 *   node src/db/migrate.js reset    DROP the public schema, then re-apply all
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import env from '../config/env.js';
import { pool, query, withTransaction, closePool } from '../config/db.js';
import logger from '../utils/logger.js';

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

const checksum = (contents) => crypto.createHash('sha256').update(contents).digest('hex').slice(0, 16);

async function ensureMigrationsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename    TEXT PRIMARY KEY,
      checksum    TEXT        NOT NULL,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      duration_ms INTEGER     NOT NULL DEFAULT 0
    )
  `);
}

async function readMigrations() {
  const entries = await fs.readdir(MIGRATIONS_DIR);
  const files = entries.filter((name) => name.endsWith('.sql')).sort();

  return Promise.all(
    files.map(async (filename) => {
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, filename), 'utf8');
      return { filename, sql, checksum: checksum(sql) };
    }),
  );
}

async function appliedMigrations() {
  const { rows } = await query('SELECT filename, checksum, applied_at FROM schema_migrations ORDER BY filename');
  return new Map(rows.map((row) => [row.filename, row]));
}

async function up() {
  await ensureMigrationsTable();

  const available = await readMigrations();
  const applied = await appliedMigrations();

  // Guard against edits to migrations that are already in the database.
  for (const migration of available) {
    const record = applied.get(migration.filename);
    if (record && record.checksum !== migration.checksum) {
      throw new Error(
        `${migration.filename} has changed since it was applied ` +
          `(stored ${record.checksum}, now ${migration.checksum}). ` +
          'Create a new migration instead of editing an applied one, ' +
          'or run "npm run db:reset" in development.',
      );
    }
  }

  const pending = available.filter((migration) => !applied.has(migration.filename));

  if (pending.length === 0) {
    logger.info('No pending migrations — schema is up to date.');
    return;
  }

  logger.info(`Applying ${pending.length} migration(s)...`);

  for (const migration of pending) {
    const startedAt = Date.now();
    await withTransaction(async (client) => {
      await client.query(migration.sql);
      await client.query(
        'INSERT INTO schema_migrations (filename, checksum, duration_ms) VALUES ($1, $2, $3)',
        [migration.filename, migration.checksum, Date.now() - startedAt],
      );
    });
    logger.info(`  applied ${migration.filename} (${Date.now() - startedAt} ms)`);
  }

  logger.info('Migrations complete.');
}

async function status() {
  await ensureMigrationsTable();
  const available = await readMigrations();
  const applied = await appliedMigrations();

  console.log('\n  Migration status');
  console.log('  ' + '-'.repeat(64));
  for (const migration of available) {
    const record = applied.get(migration.filename);
    const state = record ? 'applied' : 'pending';
    const when = record ? new Date(record.applied_at).toISOString().replace('T', ' ').slice(0, 19) : '';
    console.log(`  ${state.padEnd(8)} ${migration.filename.padEnd(26)} ${when}`);
  }
  console.log('  ' + '-'.repeat(64) + '\n');
}

async function reset() {
  if (env.isProduction) {
    throw new Error('Refusing to reset the schema with NODE_ENV=production.');
  }
  logger.warn('Dropping the public schema and every table in it...');
  await query('DROP SCHEMA public CASCADE');
  await query('CREATE SCHEMA public');
  await up();
}

const commands = { up, status, reset };

async function main() {
  const command = process.argv[2] ?? 'up';
  const handler = commands[command];
  if (!handler) {
    console.error(`Unknown command "${command}". Expected one of: ${Object.keys(commands).join(', ')}`);
    process.exitCode = 1;
    return;
  }
  await handler();
}

main()
  .catch((error) => {
    logger.error('Migration failed', { message: error.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    if (pool.totalCount > 0 || !pool.ended) await closePool().catch(() => {});
  });
