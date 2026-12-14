import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { Category } from '../categories/category.model.js';
import { Content } from './content.model.js';
import { validateStageTransition } from './content.transitions.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeContent(doc) {
  const categoryDoc =
    doc.categoryId && typeof doc.categoryId === 'object' && doc.categoryId._id
      ? doc.categoryId
      : null;

  return {
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    categoryId: categoryDoc ? String(categoryDoc._id) : String(doc.categoryId),
    category: categoryDoc
      ? {
          id: String(categoryDoc._id),
          name: categoryDoc.name,
          slug: categoryDoc.slug,
          color: categoryDoc.color,
          isActive: categoryDoc.isActive,
        }
      : null,
    ownerId: String(doc.ownerId),
    title: doc.title,
    topicSummary: doc.topicSummary ?? '',
    tags: doc.tags ?? [],
    priority: doc.priority,
    stage: doc.stage,
    status: doc.status,
    estimatedCostUsd: doc.estimatedCostUsd ?? 0,
    publishedAt: doc.publishedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function assertActiveWorkspaceCategory(workspaceId, categoryId) {
  const category = await Category.findOne({ _id: categoryId, workspaceId })
    .select('isActive')
    .lean();

  if (!category) {
    throw new ApiError(404, 'Category not found in this workspace', 'CATEGORY_NOT_FOUND');
  }

  if (!category.isActive) {
    throw new ApiError(
      400,
      'Cannot assign content to an inactive category',
      'INACTIVE_CATEGORY'
    );
  }
}

export async function listContent(workspaceId, query) {
  const {
    page,
    limit,
    stage,
    status,
    categoryId,
    priority,
    search,
    sortBy,
    sortOrder,
  } = query;

  const filter = {
    workspaceId,
    isDeleted: false,
  };

  if (stage) filter.stage = stage;
  if (status) filter.status = status;
  if (categoryId) filter.categoryId = categoryId;
  if (priority) filter.priority = priority;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: regex },
      { topicSummary: regex },
      { tags: regex },
    ];
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: -1 };
  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    Content.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug color isActive')
      .lean(),
    Content.countDocuments(filter),
  ]);

  return {
    items: docs.map(serializeContent),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function getUtcWeekWindow(numWeeks = 4) {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const diffToMonday = (utcDay + 6) % 7;
  const currentMondayMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - diffToMonday
  );

  const buckets = [];
  for (let i = numWeeks - 1; i >= 0; i -= 1) {
    const startDate = new Date(currentMondayMs - i * WEEK_MS);
    const isoDate = startDate.toISOString().slice(0, 10);
    const weekLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(startDate);
    buckets.push({
      weekStart: isoDate,
      weekLabel,
    });
  }

  return {
    windowStart: new Date(currentMondayMs - (numWeeks - 1) * WEEK_MS),
    buckets,
  };
}

export async function getContentSummary(workspaceId) {
  const wsObjectId = new mongoose.Types.ObjectId(workspaceId);
  const { windowStart, buckets } = getUtcWeekWindow(4);

  const [agg] = await Content.aggregate([
    { $match: { workspaceId: wsObjectId, isDeleted: false } },
    {
      $facet: {
        kpis: [
          {
            $group: {
              _id: null,
              totalItems: { $sum: 1 },
              activeItems: {
                $sum: {
                  $cond: [
                    { $in: ['$stage', ['published', 'archived']] },
                    0,
                    1,
                  ],
                },
              },
              inReview: {
                $sum: { $cond: [{ $eq: ['$stage', 'review'] }, 1, 0] },
              },
              publishedCount: {
                $sum: { $cond: [{ $eq: ['$stage', 'published'] }, 1, 0] },
              },
              estimatedCostUsd: { $sum: '$estimatedCostUsd' },
            },
          },
        ],
        byStage: [
          { $group: { _id: '$stage', count: { $sum: 1 } } },
          { $project: { _id: 0, stage: '$_id', count: 1 } },
        ],
        byCategory: [
          { $group: { _id: '$categoryId', count: { $sum: 1 } } },
          {
            $lookup: {
              from: 'categories',
              localField: '_id',
              foreignField: '_id',
              as: 'cat',
            },
          },
          { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              categoryId: { $toString: '$_id' },
              name: { $ifNull: ['$cat.name', 'Uncategorized'] },
              color: { $ifNull: ['$cat.color', '#64748b'] },
              count: 1,
            },
          },
          { $sort: { count: -1, name: 1 } },
        ],
        weeklyTrend: [
          { $match: { createdAt: { $gte: windowStart } } },
          {
            $group: {
              _id: {
                $dateTrunc: {
                  date: '$createdAt',
                  unit: 'week',
                  binSize: 1,
                  startOfWeek: 'monday',
                  timezone: 'UTC',
                },
              },
              created: { $sum: 1 },
              estimatedCost: { $sum: '$estimatedCostUsd' },
            },
          },
        ],
        publishedByWeek: [
          {
            $match: {
              publishedAt: { $ne: null, $gte: windowStart },
            },
          },
          {
            $group: {
              _id: {
                $dateTrunc: {
                  date: '$publishedAt',
                  unit: 'week',
                  binSize: 1,
                  startOfWeek: 'monday',
                  timezone: 'UTC',
                },
              },
              published: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const rawKpis = agg?.kpis?.[0] ?? {
    totalItems: 0,
    activeItems: 0,
    inReview: 0,
    publishedCount: 0,
    estimatedCostUsd: 0,
  };

  const trendByWeek = new Map(
    (agg?.weeklyTrend ?? []).map((entry) => [
      new Date(entry._id).toISOString().slice(0, 10),
      entry,
    ])
  );

  const publishedByWeekMap = new Map(
    (agg?.publishedByWeek ?? []).map((entry) => [
      new Date(entry._id).toISOString().slice(0, 10),
      entry.published ?? 0,
    ])
  );

  const weeklyTrend = buckets.map((bucket) => {
    const match = trendByWeek.get(bucket.weekStart);
    return {
      weekStart: bucket.weekStart,
      weekLabel: bucket.weekLabel,
      created: match?.created ?? 0,
      published: publishedByWeekMap.get(bucket.weekStart) ?? 0,
      estimatedCost: Number((match?.estimatedCost ?? 0).toFixed(2)),
    };
  });

  return {
    kpis: {
      totalItems: rawKpis.totalItems,
      activeItems: rawKpis.activeItems,
      inReview: rawKpis.inReview,
      publishedCount: rawKpis.publishedCount,
      estimatedCostUsd: Number((rawKpis.estimatedCostUsd ?? 0).toFixed(2)),
    },
    byStage: agg?.byStage ?? [],
    byCategory: agg?.byCategory ?? [],
    weeklyTrend,
  };
}

export async function createContent(workspaceId, userId, payload) {
  await assertActiveWorkspaceCategory(workspaceId, payload.categoryId);

  const created = await Content.create({
    workspaceId,
    ownerId: userId,
    categoryId: payload.categoryId,
    title: payload.title,
    topicSummary: payload.topicSummary ?? '',
    tags: payload.tags ?? [],
    priority: payload.priority ?? 'medium',
    stage: payload.stage ?? 'idea',
    status: payload.status ?? 'draft',
    estimatedCostUsd: payload.estimatedCostUsd ?? 0,
  });

  const populated = await Content.findById(created._id)
    .populate('categoryId', 'name slug color isActive')
    .lean();

  return serializeContent(populated);
}

export async function getContentById(workspaceId, contentId) {
  const doc = await Content.findOne({
    _id: contentId,
    workspaceId,
    isDeleted: false,
  })
    .populate('categoryId', 'name slug color isActive')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'Content item not found', 'CONTENT_NOT_FOUND');
  }

  return serializeContent(doc);
}

export async function updateContent(workspaceId, contentId, payload) {
  const existing = await Content.findOne({
    _id: contentId,
    workspaceId,
    isDeleted: false,
  })
    .select('stage categoryId publishedAt')
    .lean();

  if (!existing) {
    throw new ApiError(404, 'Content item not found', 'CONTENT_NOT_FOUND');
  }

  if (payload.categoryId && String(payload.categoryId) !== String(existing.categoryId)) {
    await assertActiveWorkspaceCategory(workspaceId, payload.categoryId);
  }

  if (payload.stage) {
    validateStageTransition(existing.stage, payload.stage);
  }

  const updateFields = { ...payload };
  if (payload.stage === 'published' && !existing.publishedAt) {
    updateFields.publishedAt = new Date();
  }

  const updated = await Content.findOneAndUpdate(
    { _id: contentId, workspaceId, isDeleted: false },
    { $set: updateFields },
    { new: true, runValidators: true }
  )
    .populate('categoryId', 'name slug color isActive')
    .lean();

  return serializeContent(updated);
}

export async function deleteContent(workspaceId, contentId) {
  const deleted = await Content.findOneAndUpdate(
    { _id: contentId, workspaceId, isDeleted: false },
    { $set: { isDeleted: true, deletedAt: new Date() } },
    { new: true }
  ).lean();

  if (!deleted) {
    throw new ApiError(404, 'Content item not found', 'CONTENT_NOT_FOUND');
  }

  return { id: String(deleted._id), isDeleted: true };
}
