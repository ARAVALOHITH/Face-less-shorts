import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as contentService from './content.service.js';

export const listContent = asyncHandler(async (req, res) => {
  const result = await contentService.listContent(req.auth.workspaceId, req.query);
  res
    .status(200)
    .json(new ApiResponse('Content items retrieved', result.items, result.meta));
});

export const getSummary = asyncHandler(async (req, res) => {
  const summary = await contentService.getContentSummary(req.auth.workspaceId);
  res.status(200).json(new ApiResponse('Content summary retrieved', summary));
});

export const createContent = asyncHandler(async (req, res) => {
  const item = await contentService.createContent(
    req.auth.workspaceId,
    req.auth.userId,
    req.body
  );
  res.status(201).json(new ApiResponse('Content item created', item));
});

export const getContentById = asyncHandler(async (req, res) => {
  const item = await contentService.getContentById(req.auth.workspaceId, req.params.id);
  res.status(200).json(new ApiResponse('Content item retrieved', item));
});

export const updateContent = asyncHandler(async (req, res) => {
  const item = await contentService.updateContent(
    req.auth.workspaceId,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse('Content item updated', item));
});

export const deleteContent = asyncHandler(async (req, res) => {
  const result = await contentService.deleteContent(req.auth.workspaceId, req.params.id);
  res.status(200).json(new ApiResponse('Content item deleted', result));
});
