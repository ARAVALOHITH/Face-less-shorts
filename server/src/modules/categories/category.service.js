import { ApiError } from '../../utils/ApiError.js';
import { Category } from './category.model.js';

export function generateCategorySlug(name) {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!slug) {
    throw new ApiError(400, 'Category name must contain alphanumeric characters', 'INVALID_CATEGORY_NAME');
  }

  return slug;
}

function serializeCategory(doc) {
  return {
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? '',
    color: doc.color,
    defaultAspectRatio: doc.defaultAspectRatio,
    isActive: doc.isActive,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function listCategories(workspaceId, filters = {}) {
  const query = { workspaceId };
  if (typeof filters.isActive === 'boolean') {
    query.isActive = filters.isActive;
  }

  const docs = await Category.find(query).sort({ isActive: -1, name: 1 }).lean();
  return docs.map(serializeCategory);
}

export async function createCategory(workspaceId, userId, payload) {
  const slug = generateCategorySlug(payload.name);

  const existing = await Category.exists({ workspaceId, slug });
  if (existing) {
    throw new ApiError(
      409,
      'A category with this name already exists in this workspace',
      'CATEGORY_ALREADY_EXISTS'
    );
  }

  const created = await Category.create({
    workspaceId,
    createdBy: userId,
    name: payload.name,
    slug,
    description: payload.description ?? '',
    color: payload.color ?? '#4f46e5',
    defaultAspectRatio: payload.defaultAspectRatio ?? '9:16',
    isActive: true,
  });

  return serializeCategory(created);
}

export async function updateCategory(workspaceId, categoryId, payload) {
  const updateFields = { ...payload };

  if (payload.name !== undefined) {
    const nextSlug = generateCategorySlug(payload.name);
    const duplicate = await Category.exists({
      workspaceId,
      slug: nextSlug,
      _id: { $ne: categoryId },
    });
    if (duplicate) {
      throw new ApiError(
        409,
        'A category with this name already exists in this workspace',
        'CATEGORY_ALREADY_EXISTS'
      );
    }
    updateFields.slug = nextSlug;
  }

  const updated = await Category.findOneAndUpdate(
    { _id: categoryId, workspaceId },
    { $set: updateFields },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }

  return serializeCategory(updated);
}

export async function deactivateCategory(workspaceId, categoryId) {
  const updated = await Category.findOneAndUpdate(
    { _id: categoryId, workspaceId },
    { $set: { isActive: false } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }

  return serializeCategory(updated);
}
