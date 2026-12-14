import { ApiError } from '../../utils/ApiError.js';

export const TOPIC_STATUSES = [
  'discovered',
  'shortlisted',
  'converted',
  'dismissed',
];

export const TOPIC_SOURCE_TYPES = ['manual', 'trend', 'import'];

export const ALLOWED_TOPIC_STATUS_TRANSITIONS = Object.freeze({
  discovered: ['shortlisted', 'dismissed'],
  shortlisted: ['discovered', 'dismissed'],
  dismissed: ['discovered', 'shortlisted'],
  converted: [],
});

export function validateTopicStatusTransition(currentStatus, nextStatus) {
  if (!nextStatus || currentStatus === nextStatus) {
    return;
  }

  if (currentStatus === 'converted') {
    throw new ApiError(
      400,
      'Converted topics cannot be modified',
      'TOPIC_ALREADY_CONVERTED'
    );
  }

  if (nextStatus === 'converted') {
    throw new ApiError(
      400,
      'Topics can only be marked converted through the promote endpoint',
      'INVALID_TOPIC_TRANSITION'
    );
  }

  const allowed = ALLOWED_TOPIC_STATUS_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid topic status transition from "${currentStatus}" to "${nextStatus}"`,
      'INVALID_TOPIC_TRANSITION'
    );
  }
}
