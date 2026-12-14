import { z } from 'zod';

export const updateWorkspaceSchema = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Workspace name must be at least 2 characters')
        .max(80, 'Workspace name must be at most 80 characters'),
    })
    .strict(),
};
