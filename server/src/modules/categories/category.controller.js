import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as categoryService from './category.service.js';

export const listCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(
    req.auth.workspaceId,
    req.query
  );
  res.status(200).json(new ApiResponse('Categories retrieved', categories));
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(
    req.auth.workspaceId,
    req.auth.userId,
    req.body
  );
  res.status(201).json(new ApiResponse('Category created', category));
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(
    req.auth.workspaceId,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse('Category updated', category));
});

export const deactivateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.deactivateCategory(
    req.auth.workspaceId,
    req.params.id
  );
  res.status(200).json(new ApiResponse('Category deactivated', category));
});
