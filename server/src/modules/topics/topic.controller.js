import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as topicService from './topic.service.js';

export const listTopics = asyncHandler(async (req, res) => {
  const result = await topicService.listTopics(req.auth.workspaceId, req.query);
  res
    .status(200)
    .json(new ApiResponse('Topics retrieved', result.items, result.meta));
});

export const createTopic = asyncHandler(async (req, res) => {
  const topic = await topicService.createTopic(
    req.auth.workspaceId,
    req.auth.userId,
    req.body
  );
  res.status(201).json(new ApiResponse('Topic created', topic));
});

export const getTopicById = asyncHandler(async (req, res) => {
  const topic = await topicService.getTopicById(req.auth.workspaceId, req.params.id);
  res.status(200).json(new ApiResponse('Topic retrieved', topic));
});

export const updateTopic = asyncHandler(async (req, res) => {
  const topic = await topicService.updateTopic(
    req.auth.workspaceId,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse('Topic updated', topic));
});

export const deleteTopic = asyncHandler(async (req, res) => {
  const result = await topicService.deleteTopic(req.auth.workspaceId, req.params.id);
  res.status(200).json(new ApiResponse('Topic deleted', result));
});

export const promoteTopic = asyncHandler(async (req, res) => {
  const result = await topicService.promoteTopic(
    req.auth.workspaceId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  res.status(201).json(new ApiResponse('Topic promoted to content pipeline', result));
});
