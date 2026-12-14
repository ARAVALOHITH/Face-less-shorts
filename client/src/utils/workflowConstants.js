/**
 * Workflow Stage vs. Status definitions.
 *
 * - `stage`: Represents WHERE a content item currently sits in the production pipeline.
 * - `status`: Represents the EXECUTION STATE of the item within its current stage.
 */

export const CONTENT_STAGES = {
  idea: { label: 'Idea', tone: 'slate', order: 1 },
  research: { label: 'Research', tone: 'sky', order: 2 },
  script: { label: 'Script', tone: 'indigo', order: 3 },
  storyboard: { label: 'Storyboard', tone: 'violet', order: 4 },
  assets: { label: 'Assets', tone: 'purple', order: 5 },
  voiceover: { label: 'Voiceover', tone: 'amber', order: 6 },
  rendering: { label: 'Rendering', tone: 'orange', order: 7 },
  review: { label: 'Review', tone: 'blue', order: 8 },
  approved: { label: 'Approved', tone: 'teal', order: 9 },
  published: { label: 'Published', tone: 'emerald', order: 10 },
  archived: { label: 'Archived', tone: 'neutral', order: 11 },
};

export const INITIAL_CONTENT_STAGES = ['idea', 'research', 'script'];

export const ALLOWED_STAGE_TRANSITIONS = {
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
};

export const CONTENT_STATUSES = {
  draft: { label: 'Draft', tone: 'slate' },
  in_progress: { label: 'In Progress', tone: 'indigo' },
  blocked: { label: 'Blocked', tone: 'rose' },
  completed: { label: 'Completed', tone: 'emerald' },
};

export const CONTENT_PRIORITIES = {
  low: { label: 'Low', tone: 'slate' },
  medium: { label: 'Medium', tone: 'sky' },
  high: { label: 'High', tone: 'amber' },
};

export function getStageMeta(stage) {
  return CONTENT_STAGES[stage] ?? { label: stage ?? 'Unknown', tone: 'slate', order: 99 };
}

export function getStatusMeta(status) {
  return CONTENT_STATUSES[status] ?? { label: status ?? 'Unknown', tone: 'slate' };
}

export function getPriorityMeta(priority) {
  return CONTENT_PRIORITIES[priority] ?? { label: priority ?? 'Medium', tone: 'slate' };
}
