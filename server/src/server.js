import http from 'node:http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function startServer() {
  await connectDB(env.MONGO_URI);

  const app = createApp();
  const server = http.createServer(app);

  let isShuttingDown = false;

  const shutdown = (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    app.locals.isShuttingDown = true;

    logger.info('Graceful shutdown initiated', { signal });

    const forceTimer = setTimeout(() => {
      logger.error('Graceful shutdown timed out; forcing exit', {
        timeoutMs: SHUTDOWN_TIMEOUT_MS,
      });
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error('Error closing HTTP server', { error: closeErr.message });
      } else {
        logger.info('HTTP server closed');
      }

      try {
        await disconnectDB();
        logger.info('Database disconnected cleanly');
        clearTimeout(forceTimer);
        process.exit(closeErr ? 1 : 0);
      } catch (dbErr) {
        logger.error('Error disconnecting database', { error: dbErr.message });
        clearTimeout(forceTimer);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', {
      error: reason instanceof Error ? reason.message : String(reason),
    });
    shutdown('unhandledRejection');
  });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    shutdown('uncaughtException');
  });

  server.listen(env.PORT, () => {
    logger.info('Server listening', {
      port: env.PORT,
      env: env.NODE_ENV,
      corsOrigins: env.CORS_ORIGIN,
    });
  });
}

startServer().catch((err) => {
  logger.error('Failed to start server', { error: err.message, stack: err.stack });
  process.exit(1);
});
