import mongoose from 'mongoose';
import { z } from 'zod';
import {
  KOKORO_VOICE_IDS,
  MUSIC_TRACKS,
  VIDEO_STYLES,
  VIDEO_STYLE_IDS,
} from './script.constants.js';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const scriptLineInputSchema = z
  .object({
    text: z.string().trim().min(1, 'Line text is required').max(400),
    caps: z.string().trim().max(400).optional(),
    gap: z.coerce.number().min(0).max(3).nullable().optional(),
    break: z.boolean().optional(),
    sceneNote: z.string().trim().max(300).optional(),
  })
  .strict();

const shotPlanItemInputSchema = z
  .object({
    lineIndex: z.coerce.number().int().min(0).max(59),
    visualDescription: z.string().trim().max(400).optional(),
    cameraMove: z.string().trim().max(120).optional(),
    cueWord: z.string().trim().max(60).optional(),
    transition: z.string().trim().max(60).optional(),
  })
  .strict();

const sourcesSchema = z
  .array(z.string().trim().min(1).max(500))
  .max(30)
  .transform((arr) => [...new Set(arr.filter(Boolean))]);

export const contentScriptParamSchema = {
  params: z
    .object({
      id: objectIdString,
    })
    .strict(),
};

export const scriptVersionParamSchema = {
  params: z
    .object({
      id: objectIdString,
      versionId: objectIdString,
    })
    .strict(),
};

export const createScriptVersionSchema = {
  params: contentScriptParamSchema.params,
  body: z
    .object({
      styleId: z.enum(VIDEO_STYLE_IDS),
      notes: z.string().trim().max(300).optional(),
      shotPlan: z.array(shotPlanItemInputSchema).max(60).optional(),
      script: z
        .object({
          title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
          voice: z.enum(KOKORO_VOICE_IDS),
          speed: z.coerce.number().min(0.5).max(2.0).default(1.0),
          lead: z.coerce.number().min(0).max(5).default(0.35),
          outro: z.coerce.number().min(0).max(5).default(1.0),
          gap: z.coerce.number().min(0).max(3).default(0.26),
          music: z.enum(MUSIC_TRACKS).default('bed'),
          sources: sourcesSchema.optional(),
          lines: z.array(scriptLineInputSchema).min(1, 'At least 1 narration line is required').max(60),
        })
        .strict(),
    })
    .strict()
    .superRefine((data, ctx) => {
      const style = VIDEO_STYLES[data.styleId];
      if (!style) return;

      data.script.lines.forEach((line, index) => {
        if (!line.caps) return;

        if (!style.captionRules.supportsHighlight && line.caps.includes('*')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['script', 'lines', index, 'caps'],
            message: `${style.name} captions do not support *highlight color markers`,
          });
        }

        if (style.captionRules.caseMode === 'upper' && line.caps !== line.caps.toUpperCase()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['script', 'lines', index, 'caps'],
            message: `${style.name} captions must be ALL CAPS`,
          });
        }
      });
    }),
};
