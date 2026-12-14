import { ApiError } from '../../utils/ApiError.js';

export const CONTENT_STAGES = [
  'idea',
  'research',
  'script',
  'storyboard',
  'assets',
  'voiceover',
  'rendering',
  'review',
  'approved',
  'published',
  'archived',
];

export const INITIAL_CONTENT_STAGES = ['idea', 'research', 'script'];

export const CONTENT_STATUSES = ['draft', 'in_progress', 'blocked', 'completed'];

export const CONTENT_PRIORITIES = ['low', 'medium', 'high'];

export const ALLOWED_STAGE_TRANSITIONS = Object.freeze({
  idea: ['research', 'script', 'archived'],
  research: ['idea', 'script', 'archived'],
  script: ['research', 'storyboard', 'archived'],
  storyboard: ['script', 'assets', 'archived'],
  assets: ['storyboard', 'voiceover', 'rendering', 'archived'],
  voiceover: ['assets', 'rendering', 'archived'],
  rendering: ['assets', 'voiceover', 'review', 'archived'],
  review: ['script', 'storyboard', 'rendering', 'approved', 'archived'],
  approved: ['review', 'published', 'archived'],
  published: ['archived'],
  archived: ['idea'],
});

export function validateStageTransition(currentStage, nextStage) {
  if (!nextStage || currentStage === nextStage) {
    return;
  }

  const allowed = ALLOWED_STAGE_TRANSITIONS[currentStage] ?? [];
  if (!allowed.includes(nextStage)) {
    throw new ApiError(
      400,
      `Invalid stage transition from "${currentStage}" to "${nextStage}". Allowed: ${allowed.join(', ') || 'none'}`,
      'INVALID_STAGE_TRANSITION'
    );
  }
}
