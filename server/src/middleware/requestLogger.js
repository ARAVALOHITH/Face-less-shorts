import { logger } from '../utils/logger.js';

export function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    const meta = {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ip: req.ip,
    };

    if (res.statusCode >= 500) {
      logger.error('HTTP request completed with server error', meta);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP request completed with client error', meta);
    } else {
      logger.info('HTTP request completed', meta);
    }
  });

  next();
}
