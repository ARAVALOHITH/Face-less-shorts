import { getDbStatus } from '../../config/db.js';
import { ApiResponse } from '../../utils/ApiResponse.js';

export function getHealth(req, res) {
  const database = getDbStatus();
  const payload = {
    status: database.connected ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  };

  if (!database.connected) {
    return res.status(503).json({
      success: false,
      message: 'Service unavailable: database is not connected',
      code: 'SERVICE_UNAVAILABLE',
      data: payload,
      requestId: req.id,
    });
  }

  return res.status(200).json(new ApiResponse('Service is healthy', payload));
}
