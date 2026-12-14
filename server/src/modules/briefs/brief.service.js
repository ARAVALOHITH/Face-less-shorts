import { ApiError } from '../../utils/ApiError.js';
import { Content } from '../content/content.model.js';
import { ContentBrief } from './brief.model.js';

async function assertContentExists(workspaceId, contentId) {
  const exists = await Content.exists({
    _id: contentId,
    workspaceId,
    isDeleted: false,
  });

  if (!exists) {
    throw new ApiError(404, 'Content item not found', 'CONTENT_NOT_FOUND');
  }
}

function serializeBrief(doc, contentId, workspaceId) {
  if (!doc) {
    return {
      exists: false,
      workspaceId: String(workspaceId),
      contentId: String(contentId),
      hook: '',
      targetAudience: '',
      coreTakeaway: '',
      keyPoints: [],
      researchNotes: '',
      sources: [],
      targetDurationSec: 60,
      tone: 'educational',
      isReviewed: false,
      updatedAt: null,
    };
  }

  return {
    exists: true,
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    contentId: String(doc.contentId),
    updatedBy: String(doc.updatedBy),
    hook: doc.hook ?? '',
    targetAudience: doc.targetAudience ?? '',
    coreTakeaway: doc.coreTakeaway ?? '',
    keyPoints: doc.keyPoints ?? [],
    researchNotes: doc.researchNotes ?? '',
    sources: (doc.sources ?? []).map((s) => ({
      title: s.title,
      url: s.url,
      notes: s.notes ?? '',
    })),
    targetDurationSec: doc.targetDurationSec ?? 60,
    tone: doc.tone ?? 'educational',
    isReviewed: Boolean(doc.isReviewed),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function getBrief(workspaceId, contentId) {
  await assertContentExists(workspaceId, contentId);

  const brief = await ContentBrief.findOne({ workspaceId, contentId }).lean();
  return serializeBrief(brief, contentId, workspaceId);
}

export async function upsertBrief(workspaceId, userId, contentId, payload) {
  await assertContentExists(workspaceId, contentId);

  const updated = await ContentBrief.findOneAndUpdate(
    { workspaceId, contentId },
    {
      $set: {
        ...payload,
        updatedBy: userId,
      },
      $setOnInsert: {
        workspaceId,
        contentId,
      },
    },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  return serializeBrief(updated, contentId, workspaceId);
}
