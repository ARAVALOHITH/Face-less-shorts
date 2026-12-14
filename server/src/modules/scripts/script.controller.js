import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as scriptService from './script.service.js';

export const listScriptVersions = asyncHandler(async (req, res) => {
  const result = await scriptService.listScriptVersions(
    req.auth.workspaceId,
    req.params.id
  );
  res.status(200).json(new ApiResponse('Script versions retrieved', result));
});

export const getScriptVersion = asyncHandler(async (req, res) => {
  const version = await scriptService.getScriptVersion(
    req.auth.workspaceId,
    req.params.id,
    req.params.versionId
  );
  res.status(200).json(new ApiResponse('Script version retrieved', version));
});

export const createScriptVersion = asyncHandler(async (req, res) => {
  const version = await scriptService.createScriptVersion(
    req.auth.workspaceId,
    req.auth.userId,
    req.params.id,
    req.body,
    'manual'
  );
  res.status(201).json(new ApiResponse('Script version saved', version));
});

export const activateScriptVersion = asyncHandler(async (req, res) => {
  const version = await scriptService.activateScriptVersion(
    req.auth.workspaceId,
    req.params.id,
    req.params.versionId
  );
  res.status(200).json(new ApiResponse('Script version activated', version));
});

export const restoreScriptVersion = asyncHandler(async (req, res) => {
  const version = await scriptService.restoreScriptVersion(
    req.auth.workspaceId,
    req.auth.userId,
    req.params.id,
    req.params.versionId
  );
  res.status(201).json(new ApiResponse('Script version restored', version));
});

export const exportActiveScript = asyncHandler(async (req, res) => {
  const exported = await scriptService.exportActiveScript(
    req.auth.workspaceId,
    req.params.id
  );
  res.status(200).json(new ApiResponse('Active script exported', exported));
});
