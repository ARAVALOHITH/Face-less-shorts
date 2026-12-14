import mongoose from 'mongoose';
import { z } from 'zod';
import { ASPECT_RATIOS } from './category.model.js';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex value (e.g. #4f46e5)');

export const listCategoriesSchema = {
  query: z
    .object({
      isActive: z
        .enum(['true', 'false'])
        .transform((val) => val === 'true')
        .optional(),
    })
    .strict(),
};

export const categoryIdParamSchema = {
  params: z
    .object({
      id: objectIdString,
    })
    .strict(),
};

export const createCategorySchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
      description: z.string().trim().max(240).optional(),
      color: hexColorSchema.optional(),
      defaultAspectRatio: z.enum(ASPECT_RATIOS).optional(),
    })
    .strict(),
};

export const updateCategorySchema = {
  params: categoryIdParamSchema.params,
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50).optional(),
      description: z.string().trim().max(240).optional(),
      color: hexColorSchema.optional(),
      defaultAspectRatio: z.enum(ASPECT_RATIOS).optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};
