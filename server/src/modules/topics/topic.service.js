import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { Category } from '../categories/category.model.js';
import { Content } from '../content/content.model.js';
import { Topic } from './topic.model.js';
import { validateTopicStatusTransition } from './topic.transitions.js';

let cachedSupportsTransactions = null;

async function supportsTransactions() {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    cachedSupportsTransactions = Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    cachedSupportsTransactions = false;
  }
  return cachedSupportsTransactions;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeTopic(doc) {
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
    createdBy: String(doc.createdBy),
    title: doc.title,
    angle: doc.angle ?? '',
    sourceType: doc.sourceType,
    sourceUrl: doc.sourceUrl ?? '',
    trendScore: doc.trendScore ?? 50,
    keywords: doc.keywords ?? [],
    status: doc.status,
    convertedContentId: doc.convertedContentId ? String(doc.convertedContentId) : null,
    convertedAt: doc.convertedAt ?? null,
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
      'Selected category is inactive. Please choose an active category.',
      'INACTIVE_CATEGORY'
    );
  }
}

export async function listTopics(workspaceId, query) {
  const {
    page,
    limit,
    status,
    categoryId,
    sourceType,
    search,
    sortBy,
    sortOrder,
  } = query;

  const filter = {
    workspaceId,
    isDeleted: false,
  };

  if (status) filter.status = status;
  if (categoryId) filter.categoryId = categoryId;
  if (sourceType) filter.sourceType = sourceType;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: regex },
      { angle: regex },
      { keywords: regex },
    ];
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: -1 };
  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    Topic.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug color isActive')
      .lean(),
    Topic.countDocuments(filter),
  ]);

  return {
    items: docs.map(serializeTopic),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createTopic(workspaceId, userId, payload) {
  await assertActiveWorkspaceCategory(workspaceId, payload.categoryId);

  const created = await Topic.create({
    workspaceId,
    createdBy: userId,
    categoryId: payload.categoryId,
    title: payload.title,
    angle: payload.angle ?? '',
    sourceType: payload.sourceType ?? 'manual',
    sourceUrl: payload.sourceUrl ?? '',
    trendScore: payload.trendScore ?? 50,
    keywords: payload.keywords ?? [],
    status: payload.status ?? 'discovered',
  });

  const populated = await Topic.findById(created._id)
    .populate('categoryId', 'name slug color isActive')
    .lean();

  return serializeTopic(populated);
}

export async function getTopicById(workspaceId, topicId) {
  const doc = await Topic.findOne({
    _id: topicId,
    workspaceId,
    isDeleted: false,
  })
    .populate('categoryId', 'name slug color isActive')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'Topic not found', 'TOPIC_NOT_FOUND');
  }

  return serializeTopic(doc);
}

export async function updateTopic(workspaceId, topicId, payload) {
  const existing = await Topic.findOne({
    _id: topicId,
    workspaceId,
    isDeleted: false,
  })
    .select('status categoryId')
    .lean();

  if (!existing) {
    throw new ApiError(404, 'Topic not found', 'TOPIC_NOT_FOUND');
  }

  if (existing.status === 'converted') {
    throw new ApiError(
      400,
      'Converted topics cannot be edited',
      'TOPIC_ALREADY_CONVERTED'
    );
  }

  if (payload.categoryId && String(payload.categoryId) !== String(existing.categoryId)) {
    await assertActiveWorkspaceCategory(workspaceId, payload.categoryId);
  }

  if (payload.status) {
    validateTopicStatusTransition(existing.status, payload.status);
  }

  const updated = await Topic.findOneAndUpdate(
    { _id: topicId, workspaceId, isDeleted: false, status: { $ne: 'converted' } },
    { $set: payload },
    { new: true, runValidators: true }
  )
    .populate('categoryId', 'name slug color isActive')
    .lean();

  if (!updated) {
    throw new ApiError(409, 'Topic could not be updated', 'TOPIC_CONFLICT');
  }

  return serializeTopic(updated);
}

export async function deleteTopic(workspaceId, topicId) {
  const existing = await Topic.findOne({
    _id: topicId,
    workspaceId,
    isDeleted: false,
  })
    .select('status')
    .lean();

  if (!existing) {
    throw new ApiError(404, 'Topic not found', 'TOPIC_NOT_FOUND');
  }

  if (existing.status === 'converted') {
    throw new ApiError(
      400,
      'Converted topics cannot be deleted to preserve pipeline audit history',
      'CANNOT_DELETE_CONVERTED_TOPIC'
    );
  }

  await Topic.updateOne(
    { _id: topicId, workspaceId, isDeleted: false },
    { $set: { isDeleted: true, deletedAt: new Date() } }
  );

  return { id: String(topicId), isDeleted: true };
}

export async function promoteTopic(workspaceId, userId, topicId, payload = {}) {
  const topic = await Topic.findOne({
    _id: topicId,
    workspaceId,
    isDeleted: false,
  }).lean();

  if (!topic) {
    throw new ApiError(404, 'Topic not found', 'TOPIC_NOT_FOUND');
  }

  if (topic.status === 'converted' || topic.convertedContentId) {
    throw new ApiError(
      409,
      'Topic has already been promoted to the pipeline',
      'TOPIC_ALREADY_CONVERTED'
    );
  }

  if (topic.status === 'dismissed') {
    throw new ApiError(
      400,
      'Dismissed topics must be restored before promotion',
      'TOPIC_DISMISSED'
    );
  }

  const targetCategoryId = payload.categoryId || String(topic.categoryId);
  await assertActiveWorkspaceCategory(workspaceId, targetCategoryId);

  const contentId = new mongoose.Types.ObjectId();
  const now = new Date();
  let promotedTopic;

  const executePromotion = async (session = null) => {
    const opts = session ? { session } : {};

    await Content.create(
      [
        {
          _id: contentId,
          workspaceId,
          ownerId: userId,
          categoryId: targetCategoryId,
          title: topic.title,
          topicSummary: topic.angle ?? '',
          tags: topic.keywords ?? [],
          priority: payload.priority ?? 'medium',
          stage: 'idea',
          status: 'draft',
          estimatedCostUsd: payload.estimatedCostUsd ?? 0,
        },
      ],
      opts
    );

    const updatedTopic = await Topic.findOneAndUpdate(
      {
        _id: topicId,
        workspaceId,
        isDeleted: false,
        status: { $in: ['discovered', 'shortlisted'] },
        convertedContentId: null,
      },
      {
        $set: {
          status: 'converted',
          categoryId: targetCategoryId,
          convertedContentId: contentId,
          convertedAt: now,
        },
      },
      { new: true, ...opts }
    )
      .populate('categoryId', 'name slug color isActive')
      .lean();

    if (!updatedTopic) {
      throw new ApiError(
        409,
        'Topic has already been promoted or is no longer eligible',
        'TOPIC_ALREADY_CONVERTED'
      );
    }

    promotedTopic = updatedTopic;
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await executePromotion(session);
      });
    } finally {
      await session.endSession();
    }
  } else {
    logger.warn('MongoDB standalone detected; using compensating rollback for topic promotion');
    try {
      await executePromotion(null);
    } catch (err) {
      await Content.deleteOne({ _id: contentId }).catch(() => {});
      throw err;
    }
  }

  const createdContent = await Content.findById(contentId)
    .populate('categoryId', 'name slug color isActive')
    .lean();

  return {
    topic: serializeTopic(promotedTopic),
    content: {
      id: String(createdContent._id),
      workspaceId: String(createdContent.workspaceId),
      categoryId: String(createdContent.categoryId._id),
      category: {
        id: String(createdContent.categoryId._id),
        name: createdContent.categoryId.name,
        slug: createdContent.categoryId.slug,
        color: createdContent.categoryId.color,
        isActive: createdContent.categoryId.isActive,
      },
      title: createdContent.title,
      stage: createdContent.stage,
      status: createdContent.status,
      priority: createdContent.priority,
      estimatedCostUsd: createdContent.estimatedCostUsd,
      createdAt: createdContent.createdAt,
    },
  };
}
