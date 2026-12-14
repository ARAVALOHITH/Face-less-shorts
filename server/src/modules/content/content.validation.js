import mongoose from 'mongoose';
import { z } from 'zod';
import {
  CONTENT_PRIORITIES,
  CONTENT_STAGES,
  CONTENT_STATUSES,
  INITIAL_CONTENT_STAGES,
} from './content.transitions.js';

export const SORT_ALLOWLIST = [
  'createdAt',
  'updatedAt',
  'title',
  'priority',
  'estimatedCostUsd',
  'stage',
];

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const tagsSchema = z
  .array(z.string().trim().min(1).max(32))
  .max(15)
  .transform((tags) => [...new Set(tags.map((t) => t.toLowerCase()))]);

export const contentIdParamSchema = {
  params: z
    .object({
      id: objectIdString,
    })
    .strict(),
};

export const listContentSchema = {
  query: z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
      stage: z.enum(CONTENT_STAGES).optional(),
      status: z.enum(CONTENT_STATUSES).optional(),
      categoryId: objectIdString.optional(),
      priority: z.enum(CONTENT_PRIORITIES).optional(),
      search: z.string().trim().max(100).optional(),
      sortBy: z.enum(SORT_ALLOWLIST).default('updatedAt'),
      sortOrder: z.enum(['asc', 'desc']).default('desc'),
    })
    .strict(),
};

export const createContentSchema = {
  body: z
    .object({
      title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
      categoryId: objectIdString,
      topicSummary: z.string().trim().max(1000).optional(),
      tags: tagsSchema.optional(),
      priority: z.enum(CONTENT_PRIORITIES).optional(),
      stage: z.enum(INITIAL_CONTENT_STAGES).optional(),
      status: z.enum(CONTENT_STATUSES).optional(),
      estimatedCostUsd: z.coerce.number().min(0).max(100000).optional(),
    })
    .strict(),
};

export const updateContentSchema = {
  params: contentIdParamSchema.params,
  body: z
    .object({
      title: z.string().trim().min(3).max(160).optional(),
      categoryId: objectIdString.optional(),
      topicSummary: z.string().trim().max(1000).optional(),
      tags: tagsSchema.optional(),
      priority: z.enum(CONTENT_PRIORITIES).optional(),
      stage: z.enum(CONTENT_STAGES).optional(),
      status: z.enum(CONTENT_STATUSES).optional(),
      estimatedCostUsd: z.coerce.number().min(0).max(100000).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};
