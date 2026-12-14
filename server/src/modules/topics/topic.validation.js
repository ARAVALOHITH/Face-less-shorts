import mongoose from 'mongoose';
import { z } from 'zod';
import { CONTENT_PRIORITIES } from '../content/content.transitions.js';
import { TOPIC_SOURCE_TYPES, TOPIC_STATUSES } from './topic.transitions.js';

export const TOPIC_SORT_ALLOWLIST = [
  'trendScore',
  'createdAt',
  'updatedAt',
  'title',
];

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const keywordsSchema = z
  .array(z.string().trim().min(1).max(32))
  .max(15)
  .transform((items) => [
    ...new Set(items.map((k) => k.trim().toLowerCase()).filter(Boolean)),
  ]);

const sourceUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Source URL must be a valid http:// or https:// URL');

export const topicIdParamSchema = {
  params: z
    .object({
      id: objectIdString,
    })
    .strict(),
};

export const listTopicsSchema = {
  query: z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
      status: z.enum(TOPIC_STATUSES).optional(),
      categoryId: objectIdString.optional(),
      sourceType: z.enum(TOPIC_SOURCE_TYPES).optional(),
      search: z.string().trim().max(100).optional(),
      sortBy: z.enum(TOPIC_SORT_ALLOWLIST).default('trendScore'),
      sortOrder: z.enum(['asc', 'desc']).default('desc'),
    })
    .strict(),
};

export const createTopicSchema = {
  body: z
    .object({
      title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
      categoryId: objectIdString,
      angle: z.string().trim().max(1000).optional(),
      sourceType: z.enum(TOPIC_SOURCE_TYPES).optional(),
      sourceUrl: sourceUrlSchema.optional(),
      trendScore: z.coerce.number().int().min(0).max(100).optional(),
      keywords: keywordsSchema.optional(),
      status: z.enum(['discovered', 'shortlisted']).optional(),
    })
    .strict(),
};

export const updateTopicSchema = {
  params: topicIdParamSchema.params,
  body: z
    .object({
      title: z.string().trim().min(3).max(160).optional(),
      categoryId: objectIdString.optional(),
      angle: z.string().trim().max(1000).optional(),
      sourceType: z.enum(TOPIC_SOURCE_TYPES).optional(),
      sourceUrl: sourceUrlSchema.optional(),
      trendScore: z.coerce.number().int().min(0).max(100).optional(),
      keywords: keywordsSchema.optional(),
      status: z.enum(['discovered', 'shortlisted', 'dismissed']).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const promoteTopicSchema = {
  params: topicIdParamSchema.params,
  body: z
    .object({
      categoryId: objectIdString.optional(),
      priority: z.enum(CONTENT_PRIORITIES).optional(),
      estimatedCostUsd: z.coerce.number().min(0).max(100000).optional(),
    })
    .strict(),
};
