import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { createCorsMiddleware } from './config/cors.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import authRoutes from './modules/auth/auth.routes.js';
import categoryRoutes from './modules/categories/category.routes.js';
import contentRoutes from './modules/content/content.routes.js';
import healthRoutes from './modules/health/health.routes.js';
import topicRoutes from './modules/topics/topic.routes.js';
import workspaceRoutes from './modules/workspaces/workspace.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.locals.isShuttingDown = false;

  // Reject new requests during graceful shutdown
  app.use((req, res, next) => {
    if (app.locals.isShuttingDown) {
      res.setHeader('Connection', 'close');
      return res.status(503).json({
        success: false,
        message: 'Server is shutting down',
        code: 'SERVICE_UNAVAILABLE',
        requestId: req.id,
      });
    }
    return next();
  });

  app.use(requestId);
  app.use(helmet());
  app.use(createCorsMiddleware(env.CORS_ORIGIN));
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(requestLogger);

  app.use(
    '/api',
    createRateLimiter({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
    })
  );

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/workspaces', workspaceRoutes);
  app.use('/api/v1/categories', categoryRoutes);
  app.use('/api/v1/content', contentRoutes);
  app.use('/api/v1/topics', topicRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
