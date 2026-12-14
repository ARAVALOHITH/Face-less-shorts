import { env } from '../../config/env.js';
import { CSRF_COOKIE_NAME, generateCsrfToken } from '../../middleware/csrf.js';

export const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE_RESOLVED,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

function getCsrfCookieOptions() {
  return {
    httpOnly: false,
    secure: env.COOKIE_SECURE_RESOLVED,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function setAuthCookies(res, rawRefreshToken) {
  const csrfToken = generateCsrfToken();
  res.cookie(REFRESH_COOKIE_NAME, rawRefreshToken, getRefreshCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  return csrfToken;
}

export function clearAuthCookies(res) {
  const refreshOpts = getRefreshCookieOptions();
  delete refreshOpts.maxAge;
  res.clearCookie(REFRESH_COOKIE_NAME, refreshOpts);

  const csrfOpts = getCsrfCookieOptions();
  delete csrfOpts.maxAge;
  res.clearCookie(CSRF_COOKIE_NAME, csrfOpts);
}
