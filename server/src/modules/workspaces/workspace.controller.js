import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as workspaceService from './workspace.service.js';

export const updateCurrentWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.updateCurrentWorkspace(
    req.auth.workspaceId,
    req.body
  );
  res
    .status(200)
    .json(new ApiResponse('Workspace updated successfully', { workspace }));
});
