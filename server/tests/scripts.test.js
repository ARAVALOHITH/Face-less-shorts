import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.PORT = '5061';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_scripts_test';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.LOG_LEVEL = 'error';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-at-least-32-characters-long';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_DAYS = '7';
process.env.CSRF_SECRET = 'test-csrf-secret-key-at-least-32-characters-long';
process.env.COOKIE_SAME_SITE = 'lax';
process.env.COOKIE_SECURE = 'false';
process.env.AUTH_RATE_LIMIT_MAX = '1000';

const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { User } = await import('../src/modules/users/user.model.js');
const { Workspace } = await import('../src/modules/workspaces/workspace.model.js');
const { RefreshToken } = await import('../src/modules/auth/refreshToken.model.js');
const { Category } = await import('../src/modules/categories/category.model.js');
const { Content } = await import('../src/modules/content/content.model.js');
const { ScriptVersion } = await import('../src/modules/scripts/scriptVersion.model.js');

describe('Script Studio & Versioning API', () => {
  let server;
  let baseUrl;

  before(async () => {
    await connectDB(process.env.MONGO_URI);
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  });

  beforeEach(async () => {
    await Promise.all([
      ScriptVersion.deleteMany({}),
      Content.deleteMany({}),
      Category.deleteMany({}),
      RefreshToken.deleteMany({}),
      User.deleteMany({}),
      Workspace.deleteMany({}),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await Promise.all([
      ScriptVersion.deleteMany({}),
      Content.deleteMany({}),
      Category.deleteMany({}),
      RefreshToken.deleteMany({}),
      User.deleteMany({}),
      Workspace.deleteMany({}),
    ]);
    await disconnectDB();
  });

  async function setupContentItem(email, workspaceName) {
    const reg = await (
      await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Creator',
          email,
          password: 'Password123',
          workspaceName,
        }),
      })
    ).json();

    const token = reg.data.accessToken;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const cat = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ name: 'Science' }),
        })
      ).json()
    ).data;

    const content = (
      await (
        await fetch(`${baseUrl}/content`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title: 'What If You Swallow Gum?',
            categoryId: cat.id,
          }),
        })
      ).json()
    ).data;

    return { token, headers, content };
  }

  function buildSamplePayload(overrides = {}) {
    return {
      styleId: 'inside-out',
      notes: 'Initial draft',
      shotPlan: [
        {
          lineIndex: 0,
          visualDescription: 'Hero chews gum in kitchen',
          cameraMove: 'push-in',
          cueWord: 'gum',
          transition: 'cut',
        },
      ],
      script: {
        title: 'What If You Swallow Gum?',
        voice: 'am_michael',
        speed: 1.0,
        lead: 0.4,
        outro: 0.9,
        gap: 0.3,
        music: 'bed',
        sources: ['Mayo Clinic: Gum base is not digested'],
        lines: [
          {
            text: 'What happens if you swallow your gum?',
            caps: 'WHAT *HAPPENS | IF YOU *SWALLOW | YOUR *GUM?',
            sceneNote: 'Start on hero',
          },
          {
            text: 'Well, it slides down your throat and lands right in your stomach,',
            caps: 'WELL, IT *SLIDES | DOWN YOUR *THROAT',
          },
          {
            text: 'where strong acid gets to work on it.',
            caps: 'STRONG *ACID | GETS TO *WORK',
            gap: 0.5,
          },
        ],
      },
      ...overrides,
    };
  }

  it('validates style-specific caption rules and computes sentence-level duration', async () => {
    const { headers, content } = await setupContentItem('a@example.com', 'Studio A');

    // inside-out requires ALL CAPS captions
    const badCaseRes = await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(
        buildSamplePayload({
          styleId: 'inside-out',
          script: {
            ...buildSamplePayload().script,
            lines: [{ text: 'Hello world.', caps: 'lowercase *caps' }],
          },
        })
      ),
    });
    assert.equal(badCaseRes.status, 400);

    // tall-tale rejects * highlight markers
    const badHighlightRes = await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(
        buildSamplePayload({
          styleId: 'tall-tale',
          script: {
            ...buildSamplePayload().script,
            lines: [{ text: 'Hello world.', caps: 'Hello | *world.' }],
          },
        })
      ),
    });
    assert.equal(badHighlightRes.status, 400);

    // Valid tall-tale without caps on line 1 and with valid caps on line 2
    const okTallTale = await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(
        buildSamplePayload({
          styleId: 'tall-tale',
          script: {
            ...buildSamplePayload().script,
            lines: [
              { text: 'In 1914, a couple mailed their daughter' },
              { text: 'to her grandma.', caps: 'to her | grandma.' },
            ],
          },
        })
      ),
    });
    assert.equal(okTallTale.status, 201);

    // Valid inside-out: 3 lines -> 2 sentence groups (line 0 closes with ?, lines 1+2 form 1 sentence closing with . and gap 0.5)
    // Total pauses = 0.3 + 0.5 = 0.8s (NOT 3 * 0.3)
    const okInsideOut = await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(buildSamplePayload()),
    });
    const created = (await okInsideOut.json()).data;
    assert.equal(okInsideOut.status, 201);
    assert.equal(created.versionNumber, 2);
    assert.equal(created.sentenceCount, 2);
    assert.equal(created.wordCount, 27);
    // 0.4 + 0.9 + (27 / 150 * 60 = 10.8) + (0.3 + 0.5) = 12.9
    assert.equal(created.estimatedDurationSec, 12.9);
  });

  it('exports pure faceless-shorts script.json without internal metadata', async () => {
    const { headers, content } = await setupContentItem('a@example.com', 'Studio A');

    await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(buildSamplePayload()),
    });

    const exportRes = await fetch(
      `${baseUrl}/content/${content.id}/scripts/active/export`,
      { headers }
    );
    const exportBody = await exportRes.json();
    assert.equal(exportRes.status, 200);
    assert.equal(exportBody.data.styleId, 'inside-out');
    assert.equal(exportBody.data.versionNumber, 1);

    const { scriptJson } = exportBody.data;
    assert.equal(scriptJson.title, 'What If You Swallow Gum?');
    assert.equal(scriptJson.voice, 'am_michael');
    assert.equal(scriptJson.lines[0].sceneNote, undefined);
    assert.equal(scriptJson.lines[0].gap, undefined);
    assert.equal(scriptJson.lines[2].gap, 0.5);
    assert.equal(scriptJson.shotPlan, undefined);
  });

  it('supports immutable version history, activation, restoration, and concurrent saves', async () => {
    const { headers, content } = await setupContentItem('a@example.com', 'Studio A');

    const v1Res = await fetch(`${baseUrl}/content/${content.id}/scripts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(buildSamplePayload({ notes: 'v1' })),
    });
    const v1 = (await v1Res.json()).data;

    // Concurrent saves
    const [c1, c2] = await Promise.all([
      fetch(`${baseUrl}/content/${content.id}/scripts`, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildSamplePayload({ notes: 'concurrent A' })),
      }),
      fetch(`${baseUrl}/content/${content.id}/scripts`, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildSamplePayload({ notes: 'concurrent B' })),
      }),
    ]);
    assert.ok([201, 409].includes(c1.status));
    assert.ok([201, 409].includes(c2.status));
    assert.ok(c1.status === 201 || c2.status === 201);

    const activeCountAfterSave = await ScriptVersion.countDocuments({
      contentId: content.id,
      isActive: true,
    });
    assert.equal(activeCountAfterSave, 1);

    // Concurrent activate calls
    const listBefore = (
      await (await fetch(`${baseUrl}/content/${content.id}/scripts`, { headers })).json()
    ).data;
    const latestId = listBefore.versions[0].id;

    const [a1, a2] = await Promise.all([
      fetch(`${baseUrl}/content/${content.id}/scripts/${v1.id}/activate`, {
        method: 'PATCH',
        headers,
      }),
      fetch(`${baseUrl}/content/${content.id}/scripts/${latestId}/activate`, {
        method: 'PATCH',
        headers,
      }),
    ]);
    assert.ok([200, 409].includes(a1.status));
    assert.ok([200, 409].includes(a2.status));

    const activeCountAfterActivate = await ScriptVersion.countDocuments({
      contentId: content.id,
      isActive: true,
    });
    assert.equal(activeCountAfterActivate, 1);

    // Restore v1 as a new immutable version
    const restoreRes = await fetch(
      `${baseUrl}/content/${content.id}/scripts/${v1.id}/restore`,
      { method: 'POST', headers }
    );
    const restored = (await restoreRes.json()).data;
    assert.equal(restoreRes.status, 201);
    assert.equal(restored.source, 'restore');
    assert.equal(restored.isActive, true);
    assert.ok(restored.versionNumber > v1.versionNumber);
  });

  it('enforces workspace isolation and soft-deleted content checks', async () => {
    const userA = await setupContentItem('a@example.com', 'Studio A');
    const userB = await setupContentItem('b@example.com', 'Studio B');

    const v1 = (
      await (
        await fetch(`${baseUrl}/content/${userA.content.id}/scripts`, {
          method: 'POST',
          headers: userA.headers,
          body: JSON.stringify(buildSamplePayload()),
        })
      ).json()
    ).data;

    // User B cannot list, create, activate, restore, or export User A's scripts
    assert.equal(
      (
        await fetch(`${baseUrl}/content/${userA.content.id}/scripts`, {
          headers: userB.headers,
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/content/${userA.content.id}/scripts/active/export`, {
          headers: userB.headers,
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(
          `${baseUrl}/content/${userA.content.id}/scripts/${v1.id}/activate`,
          { method: 'PATCH', headers: userB.headers }
        )
      ).status,
      404
    );

    // Soft-deleted content -> 404
    await fetch(`${baseUrl}/content/${userA.content.id}`, {
      method: 'DELETE',
      headers: userA.headers,
    });
    assert.equal(
      (
        await fetch(`${baseUrl}/content/${userA.content.id}/scripts`, {
          headers: userA.headers,
        })
      ).status,
      404
    );
  });
});
