import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

export const registerSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
      email: z.string().trim().email('Valid email is required').toLowerCase(),
      password: passwordSchema,
      workspaceName: z
        .string()
        .trim()
        .min(2, 'Workspace name must be at least 2 characters')
        .max(80)
        .optional(),
    })
    .strict(),
};

export const loginSchema = {
  body: z
    .object({
      email: z.string().trim().email('Valid email is required').toLowerCase(),
      password: z.string().min(1, 'Password is required').max(128),
    })
    .strict(),
};

export const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    })
    .strict(),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required').max(128),
      newPassword: passwordSchema,
    })
    .strict(),
};
