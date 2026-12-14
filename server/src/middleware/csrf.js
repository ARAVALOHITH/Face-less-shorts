import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const CSRF_COOKIE_NAME = 'csrfToken';

function signNonce(nonce) {
  return createHmac('sha256', env.CSRF_SECRET).update(nonce).digest('hex');
}

function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Generates a signed double-submit CSRF token formatted as `<nonce>.<hmac>`.
 */
export function generateCsrfToken() {
  const nonce = randomBytes(24).toString('hex');
  const sig = signNonce(nonce);
  return `${nonce}.${sig}`;
}

/**
 * Verifies signed double-submit CSRF token (cookie + X-CSRF-Token header + HMAC signature).
 */
export function verifyCsrf(req, _res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get('X-CSRF-Token');

  if (!cookieToken || !headerToken) {
    return next(new ApiError(403, 'Missing CSRF token', 'CSRF_INVALID'));
  }

  if (!safeEqualStrings(cookieToken, headerToken)) {
    return next(new ApiError(403, 'Invalid CSRF token', 'CSRF_INVALID'));
  }

  const parts = cookieToken.split('.');
  if (parts.length !== 2) {
    return next(new ApiError(403, 'Malformed CSRF token', 'CSRF_INVALID'));
  }

  const [nonce, providedSig] = parts;
  if (!nonce || !providedSig) {
    return next(new ApiError(403, 'Malformed CSRF token', 'CSRF_INVALID'));
  }

  const expectedSig = signNonce(nonce);
  if (!safeEqualStrings(providedSig, expectedSig)) {
    return next(new ApiError(403, 'Invalid CSRF signature', 'CSRF_INVALID'));
  }

  return next();
}
