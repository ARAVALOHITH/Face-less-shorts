import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { Content } from '../content/content.model.js';
import { computeScriptMetrics } from './script.constants.js';
import { ScriptVersion } from './scriptVersion.model.js';

const MAX_ALLOCATION_RETRIES = 5;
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

async function assertContentExists(workspaceId, contentId) {
  const content = await Content.findOne({
    _id: contentId,
    workspaceId,
    isDeleted: false,
  })
    .select('_id activeScriptVersion')
    .lean();

  if (!content) {
    throw new ApiError(404, 'Content item not found', 'CONTENT_NOT_FOUND');
  }
  return content;
}

function serializeScriptVersion(doc) {
  return {
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    contentId: String(doc.contentId),
    versionNumber: doc.versionNumber,
    styleId: doc.styleId,
    script: {
      title: doc.script.title,
      voice: doc.script.voice,
      speed: doc.script.speed,
      lead: doc.script.lead,
      outro: doc.script.outro,
      gap: doc.script.gap,
      music: doc.script.music,
      sources: doc.script.sources ?? [],
      lines: (doc.script.lines ?? []).map((ln) => ({
        text: ln.text,
        caps: ln.caps ?? '',
        gap: ln.gap ?? null,
        break: Boolean(ln.break),
        sceneNote: ln.sceneNote ?? '',
      })),
    },
    shotPlan: (doc.shotPlan ?? []).map((item) => ({
      lineIndex: item.lineIndex,
      visualDescription: item.visualDescription ?? '',
      cameraMove: item.cameraMove ?? '',
      cueWord: item.cueWord ?? '',
      transition: item.transition ?? '',
    })),
    wordCount: doc.wordCount,
    sentenceCount: doc.sentenceCount,
    estimatedDurationSec: doc.estimatedDurationSec,
    source: doc.source,
    notes: doc.notes ?? '',
    isActive: Boolean(doc.isActive),
    createdBy: String(doc.createdBy),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toRenderScriptJson(scriptDoc) {
  return {
    title: scriptDoc.title,
    voice: scriptDoc.voice,
    speed: scriptDoc.speed,
    lead: scriptDoc.lead,
    outro: scriptDoc.outro,
    gap: scriptDoc.gap,
    music: scriptDoc.music,
    sources: scriptDoc.sources ?? [],
    lines: (scriptDoc.lines ?? []).map((ln) => {
      const out = { text: ln.text };
      if (ln.caps) out.caps = ln.caps;
      if (ln.gap !== null && ln.gap !== undefined) out.gap = ln.gap;
      if (ln.break) out.break = true;
      return out;
    }),
  };
}

async function allocateAndInsertVersion(
  { workspaceId, contentId, userId, styleId, script, shotPlan, notes, source },
  session = null
) {
  const opts = session ? { session } : {};
  const metrics = computeScriptMetrics(script);

  const latest = await ScriptVersion.findOne({ workspaceId, contentId })
    .sort({ versionNumber: -1 })
    .select('versionNumber')
    .session(session)
    .lean();

  const nextVersion = (latest?.versionNumber ?? 0) + 1;

  await ScriptVersion.updateMany(
    { workspaceId, contentId, isActive: true },
    { $set: { isActive: false } },
    opts
  );

  const [created] = await ScriptVersion.create(
    [
      {
        workspaceId,
        contentId,
        versionNumber: nextVersion,
        styleId,
        script,
        shotPlan: shotPlan ?? [],
        wordCount: metrics.wordCount,
        sentenceCount: metrics.sentenceCount,
        estimatedDurationSec: metrics.estimatedDurationSec,
        source,
        notes: notes ?? '',
        isActive: true,
        createdBy: userId,
      },
    ],
    opts
  );

  await Content.updateOne(
    { _id: contentId, workspaceId, isDeleted: false },
    { $set: { activeScriptVersion: nextVersion } },
    opts
  );

  return created;
}

export async function listScriptVersions(workspaceId, contentId) {
  const content = await assertContentExists(workspaceId, contentId);

  const versions = await ScriptVersion.find({ workspaceId, contentId })
    .sort({ versionNumber: -1 })
    .lean();

  return {
    activeVersionNumber: content.activeScriptVersion ?? null,
    versions: versions.map(serializeScriptVersion),
  };
}

export async function getScriptVersion(workspaceId, contentId, versionId) {
  await assertContentExists(workspaceId, contentId);

  const doc = await ScriptVersion.findOne({
    _id: versionId,
    workspaceId,
    contentId,
  }).lean();

  if (!doc) {
    throw new ApiError(404, 'Script version not found', 'SCRIPT_VERSION_NOT_FOUND');
  }

  return serializeScriptVersion(doc);
}

export async function createScriptVersion(
  workspaceId,
  userId,
  contentId,
  payload,
  source = 'manual'
) {
  await assertContentExists(workspaceId, contentId);

  const useTx = await supportsTransactions();

  for (let attempt = 1; attempt <= MAX_ALLOCATION_RETRIES; attempt += 1) {
    try {
      let createdDoc;
      if (useTx) {
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            createdDoc = await allocateAndInsertVersion(
              {
                workspaceId,
                contentId,
                userId,
                styleId: payload.styleId,
                script: payload.script,
                shotPlan: payload.shotPlan,
                notes: payload.notes,
                source,
              },
              session
            );
          });
        } finally {
          await session.endSession();
        }
      } else {
        if (attempt === 1) {
          logger.warn(
            'MongoDB standalone detected; using best-effort retry allocation for script version'
          );
        }
        createdDoc = await allocateAndInsertVersion({
          workspaceId,
          contentId,
          userId,
          styleId: payload.styleId,
          script: payload.script,
          shotPlan: payload.shotPlan,
          notes: payload.notes,
          source,
        });
      }

      return serializeScriptVersion(createdDoc);
    } catch (err) {
      const isDupKey = err?.code === 11000;
      if (isDupKey && attempt < MAX_ALLOCATION_RETRIES) {
        continue;
      }
      if (isDupKey) {
        // Best-effort reconciliation on standalone if a concurrent write left no active pointer
        const latestActive = await ScriptVersion.findOne({
          workspaceId,
          contentId,
          isActive: true,
        })
          .select('versionNumber')
          .lean();
        if (latestActive) {
          await Content.updateOne(
            { _id: contentId, workspaceId },
            { $set: { activeScriptVersion: latestActive.versionNumber } }
          ).catch(() => {});
        }
        throw new ApiError(
          409,
          'Concurrent script save detected. Please retry.',
          'VERSION_CONFLICT'
        );
      }
      throw err;
    }
  }

  throw new ApiError(409, 'Concurrent script save detected. Please retry.', 'VERSION_CONFLICT');
}

export async function activateScriptVersion(workspaceId, contentId, versionId) {
  await assertContentExists(workspaceId, contentId);

  const target = await ScriptVersion.findOne({
    _id: versionId,
    workspaceId,
    contentId,
  })
    .select('versionNumber')
    .lean();

  if (!target) {
    throw new ApiError(404, 'Script version not found', 'SCRIPT_VERSION_NOT_FOUND');
  }

  const useTx = await supportsTransactions();

  const performSwitch = async (session = null) => {
    const opts = session ? { session } : {};
    await ScriptVersion.updateMany(
      { workspaceId, contentId, _id: { $ne: versionId }, isActive: true },
      { $set: { isActive: false } },
      opts
    );

    const updated = await ScriptVersion.findOneAndUpdate(
      { _id: versionId, workspaceId, contentId },
      { $set: { isActive: true } },
      { new: true, ...opts }
    ).lean();

    await Content.updateOne(
      { _id: contentId, workspaceId, isDeleted: false },
      { $set: { activeScriptVersion: target.versionNumber } },
      opts
    );

    return updated;
  };

  for (let attempt = 1; attempt <= MAX_ALLOCATION_RETRIES; attempt += 1) {
    try {
      let updated;
      if (useTx) {
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            updated = await performSwitch(session);
          });
        } finally {
          await session.endSession();
        }
      } else {
        updated = await performSwitch(null);
      }
      return serializeScriptVersion(updated);
    } catch (err) {
      if (err?.code === 11000 && attempt < MAX_ALLOCATION_RETRIES) {
        continue;
      }
      if (err?.code === 11000) {
        throw new ApiError(
          409,
          'Concurrent version activation detected. Please retry.',
          'VERSION_CONFLICT'
        );
      }
      throw err;
    }
  }

  throw new ApiError(
    409,
    'Concurrent version activation detected. Please retry.',
    'VERSION_CONFLICT'
  );
}

export async function restoreScriptVersion(workspaceId, userId, contentId, versionId) {
  await assertContentExists(workspaceId, contentId);

  const target = await ScriptVersion.findOne({
    _id: versionId,
    workspaceId,
    contentId,
  }).lean();

  if (!target) {
    throw new ApiError(404, 'Script version not found', 'SCRIPT_VERSION_NOT_FOUND');
  }

  return createScriptVersion(
    workspaceId,
    userId,
    contentId,
    {
      styleId: target.styleId,
      script: target.script,
      shotPlan: target.shotPlan ?? [],
      notes: `Restored from v${target.versionNumber}`,
    },
    'restore'
  );
}

export async function exportActiveScript(workspaceId, contentId) {
  await assertContentExists(workspaceId, contentId);

  const active = await ScriptVersion.findOne({
    workspaceId,
    contentId,
    isActive: true,
  }).lean();

  if (!active) {
    throw new ApiError(
      404,
      'No active script version found for this content item',
      'NO_ACTIVE_SCRIPT'
    );
  }

  return {
    styleId: active.styleId,
    versionNumber: active.versionNumber,
    scriptJson: toRenderScriptJson(active.script),
    shotPlan: (active.shotPlan ?? []).map((item) => ({
      lineIndex: item.lineIndex,
      visualDescription: item.visualDescription ?? '',
      cameraMove: item.cameraMove ?? '',
      cueWord: item.cueWord ?? '',
      transition: item.transition ?? '',
    })),
  };
}
