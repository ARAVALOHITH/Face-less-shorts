import mongoose from 'mongoose';
import { z } from 'zod';
import { BRIEF_TONES } from './brief.model.js';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Source URL is required')
  .max(500)
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Source URL must be a valid http:// or https:// URL');

const sourceInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Source title is required').max(160),
    url: httpUrlSchema,
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

const keyPointsSchema = z
  .array(z.string().trim().min(1).max(240))
  .max(20)
  .transform((points) => [...new Set(points.map((p) => p.trim()).filter(Boolean))]);

export const briefParamSchema = {
  params: z
    .object({
      id: objectIdString,
    })
    .strict(),
};

export const upsertBriefSchema = {
  params: briefParamSchema.params,
  body: z
    .object({
      hook: z.string().trim().max(500).optional(),
      targetAudience: z.string().trim().max(200).optional(),
      coreTakeaway: z.string().trim().max(500).optional(),
      keyPoints: keyPointsSchema.optional(),
      researchNotes: z.string().trim().max(8000).optional(),
      sources: z.array(sourceInputSchema).max(20).optional(),
      targetDurationSec: z.coerce.number().int().min(15).max(300).optional(),
      tone: z.enum(BRIEF_TONES).optional(),
      isReviewed: z.boolean().optional(),
    })
    .strict(),
};
