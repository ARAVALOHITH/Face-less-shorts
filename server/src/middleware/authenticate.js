import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired access token', 'INVALID_ACCESS_TOKEN');
  }

  const userDoc = await User.findById(payload.sub)
    .select('name email role workspaceId isActive tokenVersion')
    .populate('workspaceId', 'name slug isActive')
    .lean();

  if (!userDoc || !userDoc.isActive) {
    throw new ApiError(401, 'Account is inactive or no longer exists', 'UNAUTHORIZED');
  }

  if (userDoc.tokenVersion !== payload.tokenVersion) {
    throw new ApiError(401, 'Session has been revoked', 'TOKEN_REVOKED');
  }

  const workspace = userDoc.workspaceId;
  if (!workspace || !workspace.isActive) {
    throw new ApiError(403, 'Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
  }

  const workspaceId = String(workspace._id);
  req.auth = {
    userId: String(userDoc._id),
    workspaceId,
    role: userDoc.role,
  };
  req.user = {
    ...userDoc,
    workspaceId,
  };
  req.workspace = workspace;

  next();
});

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      return next(new ApiError(403, 'Insufficient permissions', 'FORBIDDEN'));
    }
    return next();
  };
}

export function assertWorkspaceAccess(resourceWorkspaceId, authWorkspaceId) {
  if (!resourceWorkspaceId || String(resourceWorkspaceId) !== String(authWorkspaceId)) {
    throw new ApiError(403, 'Access to this workspace resource is forbidden', 'WORKSPACE_FORBIDDEN');
  }
}
