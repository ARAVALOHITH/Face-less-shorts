import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from './auth.cookies.js';
import * as authService from './auth.service.js';

function getRequestMetadata(req) {
  return {
    userAgent: req.get('User-Agent')?.slice(0, 300) ?? null,
    ip: req.ip ?? null,
  };
}

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, getRequestMetadata(req));
  setAuthCookies(res, result.refreshToken);

  res.status(201).json(
    new ApiResponse('Account registered successfully', {
      accessToken: result.accessToken,
      user: result.user,
      workspace: result.workspace,
    })
  );
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, getRequestMetadata(req));
  setAuthCookies(res, result.refreshToken);

  res.status(200).json(
    new ApiResponse('Logged in successfully', {
      accessToken: result.accessToken,
      user: result.user,
      workspace: result.workspace,
    })
  );
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  try {
    const result = await authService.refreshSession(
      rawRefreshToken,
      getRequestMetadata(req)
    );
    setAuthCookies(res, result.refreshToken);

    res.status(200).json(
      new ApiResponse('Session refreshed', {
        accessToken: result.accessToken,
        user: result.user,
        workspace: result.workspace,
      })
    );
  } catch (err) {
    if (err.code !== 'REFRESH_CONFLICT') {
      clearAuthCookies(res);
    }
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout(rawRefreshToken);
  clearAuthCookies(res);

  res.status(200).json(new ApiResponse('Logged out successfully', null));
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.auth.userId);
  clearAuthCookies(res);

  res.status(200).json(new ApiResponse('Logged out from all devices', null));
});

export const me = asyncHandler(async (req, res) => {
  const profile = authService.getCurrentProfile(req.user, req.workspace);
  res.status(200).json(new ApiResponse('Authenticated user profile', profile));
});

export const updateProfile = asyncHandler(async (req, res) => {
  const result = await authService.updateProfile(req.auth.userId, req.body);
  res.status(200).json(new ApiResponse('Profile updated successfully', result));
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.auth.userId,
    req.auth.workspaceId,
    req.body,
    getRequestMetadata(req)
  );
  setAuthCookies(res, result.refreshToken);

  res.status(200).json(
    new ApiResponse('Password changed successfully', {
      accessToken: result.accessToken,
      user: result.user,
      workspace: result.workspace,
    })
  );
});
