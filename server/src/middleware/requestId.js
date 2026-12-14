import { randomUUID } from 'node:crypto';

const VALID_REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

/**
 * Validates incoming X-Request-Id header or generates a fresh UUID.
 */
export function requestId(req, res, next) {
  const incoming = req.get('X-Request-Id');
  const id =
    typeof incoming === 'string' && VALID_REQUEST_ID_REGEX.test(incoming.trim())
      ? incoming.trim()
      : randomUUID();

  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
}
