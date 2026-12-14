import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as briefService from './brief.service.js';

export const getBrief = asyncHandler(async (req, res) => {
  const brief = await briefService.getBrief(req.auth.workspaceId, req.params.id);
  res.status(200).json(new ApiResponse('Content brief retrieved', brief));
});

export const upsertBrief = asyncHandler(async (req, res) => {
  const brief = await briefService.upsertBrief(
    req.auth.workspaceId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse('Content brief saved', brief));
});
