import cors from 'cors';
import { ApiError } from '../utils/ApiError.js';

/**
 * Builds strict CORS middleware from an explicit array of allowed origins.
 * Requests without an Origin header (e.g., curl, server-to-server) are allowed.
 * @param {string[]} allowedOrigins
 */
export function createCorsMiddleware(allowedOrigins) {
  const allowlist = new Set(allowedOrigins);

  return cors({
    origin(origin, callback) {
      if (!origin || allowlist.has(origin)) {
        return callback(null, true);
      }
      return callback(
        new ApiError(403, 'Origin not allowed by CORS policy', 'CORS_FORBIDDEN')
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-CSRF-Token'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });
}
