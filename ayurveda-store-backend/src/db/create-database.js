/**
 * Creates the application database if it does not exist yet.
 *
 * Connects to the maintenance database `postgres` (which always exists) to
 * issue CREATE DATABASE, because you cannot create a database from inside the
 * database you are creating.
 *
 * Run with: npm run db:create
 */
import pg from 'pg';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const { Client } = pg;

async function main() {
  const target = env.db.connectionString
    ? new URL(env.db.connectionString).pathname.replace(/^\//, '')
    : env.db.database;

  const admin = new Client(
    env.db.connectionString
      ? { connectionString: env.db.connectionString.replace(/\/[^/]*$/, '/postgres'), ssl: env.db.ssl }
      : { host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, database: 'postgres', ssl: env.db.ssl },
  );

  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [target]);
    if (rowCount > 0) {
      logger.info(`Database "${target}" already exists — nothing to do.`);
      return;
    }
    // Identifiers cannot be parameterised; `target` comes from our own config,
    // and is quoted to survive any unusual characters.
    await admin.query(`CREATE DATABASE "${target.replace(/"/g, '""')}"`);
    logger.info(`Database "${target}" created.`);
  } finally {
    await admin.end();
  }
}

main().catch((error) => {
  logger.error('Could not create database', { message: error.message });
  process.exitCode = 1;
});
