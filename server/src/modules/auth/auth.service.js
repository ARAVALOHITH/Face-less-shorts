import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { User } from '../users/user.model.js';
import { Workspace } from '../workspaces/workspace.model.js';
import { RefreshToken } from './refreshToken.model.js';

const BCRYPT_ROUNDS = 12;

let cachedSupportsTransactions = null;

async function supportsTransactions() {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    cachedSupportsTransactions = Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    cachedSupportsTransactions = false;
  }
  return cachedSupportsTransactions;
}

function hashToken(rawToken) {
  return createHash('sha256').update(rawToken).digest('hex');
}

function generateRawRefreshToken() {
  return randomBytes(64).toString('hex');
}

function getRefreshExpiresAt() {
  return new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      workspaceId: String(user.workspaceId),
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

function buildWorkspaceSlug(baseName) {
  const cleaned = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = randomBytes(3).toString('hex');
  return `${cleaned || 'studio'}-${suffix}`;
}

function serializeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    workspaceId: String(user.workspaceId),
  };
}

function serializeWorkspace(workspace) {
  return {
    id: String(workspace._id),
    name: workspace.name,
    slug: workspace.slug,
  };
}

export async function register({ name, email, password, workspaceName }, metadata = {}) {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_IN_USE');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const userId = new mongoose.Types.ObjectId();
  const workspaceId = new mongoose.Types.ObjectId();
  const resolvedWorkspaceName = workspaceName || `${name}'s Studio`;
  const slug = buildWorkspaceSlug(resolvedWorkspaceName);
  const rawRefreshToken = generateRawRefreshToken();
  const tokenHash = hashToken(rawRefreshToken);
  const familyId = randomUUID();
  const expiresAt = getRefreshExpiresAt();

  let createdUser;
  let createdWorkspace;

  const createEntities = async (session = null) => {
    const opts = session ? { session } : {};
    const [workspace] = await Workspace.create(
      [
        {
          _id: workspaceId,
          name: resolvedWorkspaceName,
          slug,
          ownerId: userId,
          isActive: true,
        },
      ],
      opts
    );

    const [user] = await User.create(
      [
        {
          _id: userId,
          name,
          email,
          passwordHash,
          workspaceId,
          role: 'owner',
          isActive: true,
          tokenVersion: 0,
        },
      ],
      opts
    );

    await RefreshToken.create(
      [
        {
          userId,
          workspaceId,
          tokenHash,
          familyId,
          expiresAt,
          userAgent: metadata.userAgent ?? null,
          ip: metadata.ip ?? null,
        },
      ],
      opts
    );

    createdWorkspace = workspace;
    createdUser = user;
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await createEntities(session);
      });
    } finally {
      await session.endSession();
    }
  } else {
    logger.warn('MongoDB standalone detected; using compensating rollback for registration');
    try {
      await createEntities(null);
    } catch (err) {
      await Promise.allSettled([
        RefreshToken.deleteMany({ userId }),
        User.deleteOne({ _id: userId }),
        Workspace.deleteOne({ _id: workspaceId }),
      ]);
      throw err;
    }
  }

  const accessToken = signAccessToken(createdUser);

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: serializeUser(createdUser),
    workspace: serializeWorkspace(createdWorkspace),
  };
}

export async function login({ email, password }, metadata = {}) {
  const user = await User.findOne({ email }).select('+passwordHash').lean();
  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated', 'ACCOUNT_INACTIVE');
  }

  const workspace = await Workspace.findById(user.workspaceId)
    .select('name slug isActive')
    .lean();

  if (!workspace || !workspace.isActive) {
    throw new ApiError(403, 'Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
  }

  const rawRefreshToken = generateRawRefreshToken();
  const tokenHash = hashToken(rawRefreshToken);

  await RefreshToken.create({
    userId: user._id,
    workspaceId: user.workspaceId,
    tokenHash,
    familyId: randomUUID(),
    expiresAt: getRefreshExpiresAt(),
    userAgent: metadata.userAgent ?? null,
    ip: metadata.ip ?? null,
  });

  const accessToken = signAccessToken(user);

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: serializeUser(user),
    workspace: serializeWorkspace(workspace),
  };
}

export async function refreshSession(rawRefreshToken, metadata = {}) {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token missing', 'INVALID_REFRESH_TOKEN');
  }

  const now = new Date();
  const currentHash = hashToken(rawRefreshToken);
  const newRawRefreshToken = generateRawRefreshToken();
  const newTokenHash = hashToken(newRawRefreshToken);

  const claimed = await RefreshToken.findOneAndUpdate(
    {
      tokenHash: currentHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        revokedAt: now,
        replacedByTokenHash: newTokenHash,
      },
    },
    { new: false }
  ).lean();

  if (!claimed) {
    const existing = await RefreshToken.findOne({ tokenHash: currentHash }).lean();
    if (existing && existing.revokedAt) {
      const elapsedMs = now.getTime() - new Date(existing.revokedAt).getTime();
      if (existing.replacedByTokenHash && elapsedMs <= 2000) {
        const replacement = await RefreshToken.findOne({
          tokenHash: existing.replacedByTokenHash,
        })
          .select('revokedAt expiresAt')
          .lean();

        if (replacement && !replacement.revokedAt && replacement.expiresAt > now) {
          throw new ApiError(
            409,
            'Concurrent refresh already completed. Please retry.',
            'REFRESH_CONFLICT'
          );
        }
      }

      await RefreshToken.updateMany(
        { familyId: existing.familyId, revokedAt: null },
        { $set: { revokedAt: now } }
      );
      logger.warn('Refresh token reuse detected; family revoked', {
        userId: String(existing.userId),
        familyId: existing.familyId,
      });
      throw new ApiError(
        401,
        'Refresh token reuse detected. Please log in again.',
        'TOKEN_REUSE_DETECTED'
      );
    }

    throw new ApiError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const [user, workspace] = await Promise.all([
    User.findById(claimed.userId)
      .select('name email role workspaceId isActive tokenVersion')
      .lean(),
    Workspace.findById(claimed.workspaceId)
      .select('name slug isActive')
      .lean(),
  ]);

  if (!user || !user.isActive || !workspace || !workspace.isActive) {
    throw new ApiError(401, 'Account or workspace is inactive', 'UNAUTHORIZED');
  }

  await RefreshToken.create({
    userId: user._id,
    workspaceId: workspace._id,
    tokenHash: newTokenHash,
    familyId: claimed.familyId,
    expiresAt: getRefreshExpiresAt(),
    userAgent: metadata.userAgent ?? null,
    ip: metadata.ip ?? null,
  });

  const accessToken = signAccessToken(user);

  return {
    accessToken,
    refreshToken: newRawRefreshToken,
    user: serializeUser(user),
    workspace: serializeWorkspace(workspace),
  };
}

export async function logout(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function logoutAll(userId) {
  const now = new Date();
  await Promise.all([
    RefreshToken.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: now } }
    ),
    User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
  ]);
}

export function getCurrentProfile(user, workspace) {
  if (!workspace || !workspace.isActive) {
    throw new ApiError(403, 'Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
  }

  return {
    user: serializeUser(user),
    workspace: serializeWorkspace(workspace),
  };
}

export async function updateProfile(userId, { name }) {
  const updated = await User.findOneAndUpdate(
    { _id: userId, isActive: true },
    { $set: { name } },
    { new: true, runValidators: true }
  )
    .select('name email role workspaceId')
    .lean();

  if (!updated) {
    throw new ApiError(404, 'User not found or inactive', 'USER_NOT_FOUND');
  }

  return { user: serializeUser(updated) };
}

export async function changePassword(
  userId,
  workspaceId,
  { currentPassword, newPassword },
  metadata = {}
) {
  const user = await User.findById(userId)
    .select('+passwordHash name email role workspaceId isActive tokenVersion')
    .lean();

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account is inactive or no longer exists', 'UNAUTHORIZED');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new ApiError(
      400,
      'Current password is incorrect',
      'INVALID_CURRENT_PASSWORD'
    );
  }

  if (currentPassword === newPassword) {
    throw new ApiError(
      400,
      'New password must be different from your current password',
      'SAME_PASSWORD'
    );
  }

  const workspace = await Workspace.findById(workspaceId)
    .select('name slug isActive')
    .lean();

  if (!workspace || !workspace.isActive) {
    throw new ApiError(403, 'Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
  }

  const nextPasswordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const now = new Date();
  const newRawRefreshToken = generateRawRefreshToken();
  const newTokenHash = hashToken(newRawRefreshToken);
  const newFamilyId = randomUUID();
  const expiresAt = getRefreshExpiresAt();

  let updatedUser;

  const applyPasswordAndSessions = async (session = null) => {
    const opts = session ? { session } : {};

    updatedUser = await User.findOneAndUpdate(
      { _id: userId, isActive: true },
      {
        $set: { passwordHash: nextPasswordHash },
        $inc: { tokenVersion: 1 },
      },
      { new: true, ...opts }
    )
      .select('name email role workspaceId tokenVersion')
      .lean();

    if (!updatedUser) {
      throw new ApiError(401, 'Account is inactive or no longer exists', 'UNAUTHORIZED');
    }

    await RefreshToken.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: now } },
      opts
    );

    await RefreshToken.create(
      [
        {
          userId,
          workspaceId,
          tokenHash: newTokenHash,
          familyId: newFamilyId,
          expiresAt,
          userAgent: metadata.userAgent ?? null,
          ip: metadata.ip ?? null,
        },
      ],
      opts
    );
  };

  if (await supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await applyPasswordAndSessions(session);
      });
    } finally {
      await session.endSession();
    }
  } else {
    await applyPasswordAndSessions(null);
  }

  const accessToken = signAccessToken(updatedUser);

  return {
    accessToken,
    refreshToken: newRawRefreshToken,
    user: serializeUser(updatedUser),
    workspace: serializeWorkspace(workspace),
  };
}
