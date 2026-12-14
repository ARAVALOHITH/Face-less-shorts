import { ApiError } from '../../utils/ApiError.js';
import { Workspace } from './workspace.model.js';

export async function updateCurrentWorkspace(workspaceId, { name }) {
  const updated = await Workspace.findOneAndUpdate(
    { _id: workspaceId, isActive: true },
    { $set: { name } },
    { new: true, runValidators: true }
  )
    .select('name slug')
    .lean();

  if (!updated) {
    throw new ApiError(404, 'Workspace not found or inactive', 'WORKSPACE_NOT_FOUND');
  }

  return {
    id: String(updated._id),
    name: updated.name,
    slug: updated.slug,
  };
}
