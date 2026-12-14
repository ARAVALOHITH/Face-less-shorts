import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGO_URI: z
      .string()
      .trim()
      .min(1, 'MONGO_URI is required')
      .refine(
        (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
        'MONGO_URI must start with mongodb:// or mongodb+srv://'
      ),
    CORS_ORIGIN: z
      .string()
      .trim()
      .min(1, 'CORS_ORIGIN is required')
      .transform((val) =>
        val
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      )
      .refine((origins) => origins.length > 0, 'At least one CORS_ORIGIN must be provided')
      .refine(
        (origins) => !origins.includes('*'),
        'Wildcard (*) CORS_ORIGIN is not allowed with credentials'
      )
      .refine(
        (origins) =>
          origins.every((origin) => {
            try {
              const parsed = new URL(origin);
              return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
              return false;
            }
          }),
        'Every CORS_ORIGIN entry must be a valid http:// or https:// URL'
      ),
    LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
    TRUST_PROXY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((val) => val === 'true'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),

    // Authentication & Cookie settings
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().trim().min(1).default('15m'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    CSRF_SECRET: z
      .string()
      .min(32, 'CSRF_SECRET must be at least 32 characters'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_SECURE: z.enum(['true', 'false', 'auto']).default('auto'),
    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  })
  .transform((data) => {
    const resolvedCookieSecure =
      data.COOKIE_SAME_SITE === 'none'
        ? true
        : data.COOKIE_SECURE === 'auto'
          ? data.NODE_ENV === 'production'
          : data.COOKIE_SECURE === 'true';

    return {
      ...data,
      COOKIE_SECURE_RESOLVED: resolvedCookieSecure,
    };
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      message: 'Environment validation failed',
      errors: formatted,
    })
  );
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
