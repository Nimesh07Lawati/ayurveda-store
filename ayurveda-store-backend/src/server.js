/**
 * Process entry point.
 *
 * Responsible for everything around the Express app rather than in it:
 * configuration validation, database reachability, and a graceful shutdown
 * that lets in-flight requests finish before the process exits.
 */
import { createApp } from './app.js';
import env, { assertEnv } from './config/env.js';
import { assertDatabaseConnection, closePool } from './config/db.js';
import logger from './utils/logger.js';

async function start() {
  assertEnv();

  // Fail at boot rather than on the first request, so a bad DATABASE_URL in a
  // deploy is caught by the health check instead of by a customer.
  await assertDatabaseConnection();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info('Server listening', {
      url: `http://localhost:${env.port}`,
      api: `http://localhost:${env.port}/api/v1`,
      cms: `http://localhost:${env.port}/admin`,
      env: env.nodeEnv,
    });
  });

  // Slightly above the typical 60s load-balancer idle timeout, so the balancer
  // closes idle connections first and we never cut one mid-response.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 70_000;

  /**
   * Graceful shutdown: stop accepting new connections, let open ones drain,
   * then close the database pool. The 10s cap stops a hung request from
   * blocking a deploy forever.
   */
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}, shutting down gracefully...`);

    const forceExit = setTimeout(() => {
      logger.error('Shutdown timed out after 10s, forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async (error) => {
      if (error) logger.error('Error closing HTTP server', { message: error.message });
      await closePool().catch(() => {});
      clearTimeout(forceExit);
      logger.info('Shutdown complete.');
      process.exit(error ? 1 : 0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // A promise rejection nobody handled is a bug; log it loudly but keep
  // serving, since the process is usually still healthy.
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason: String(reason) });
  });

  // An uncaught exception leaves the process in an undefined state — log and
  // exit so the supervisor restarts a clean one.
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception, exiting', { message: error.message, stack: error.stack });
    shutdown('uncaughtException').finally(() => process.exit(1));
  });
}

start().catch((error) => {
  logger.error('Failed to start server', { message: error.message, stack: error.stack });
  process.exit(1);
});
