import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.PORT = '5060';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_briefs_test';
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
const { ContentBrief } = await import('../src/modules/briefs/brief.model.js');

describe('Content Briefs & Research API', () => {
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
      ContentBrief.deleteMany({}),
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
      ContentBrief.deleteMany({}),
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
            title: 'How Fusion Reactors Work',
            categoryId: cat.id,
          }),
        })
      ).json()
    ).data;

    return { token, headers, content };
  }

  it('returns default brief before first save, upserts brief, and validates source URLs', async () => {
    const { headers, content } = await setupContentItem('a@example.com', 'Studio A');

    // Default shape before creation
    const initialRes = await fetch(`${baseUrl}/content/${content.id}/brief`, {
      headers,
    });
    const initialBody = await initialRes.json();
    assert.equal(initialRes.status, 200);
    assert.equal(initialBody.data.exists, false);
    assert.equal(initialBody.data.targetDurationSec, 60);

    // Invalid source URL (javascript:) -> 400
    const badUrlRes = await fetch(`${baseUrl}/content/${content.id}/brief`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        sources: [{ title: 'XSS', url: 'javascript:alert(1)' }],
      }),
    });
    assert.equal(badUrlRes.status, 400);

    // Strict schema rejects unknown fields (workspaceId)
    const strictRes = await fetch(`${baseUrl}/content/${content.id}/brief`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        hook: 'What if we had unlimited clean energy?',
        workspaceId: '000000000000000000000000',
      }),
    });
    assert.equal(strictRes.status, 400);

    // Valid upsert
    const putRes = await fetch(`${baseUrl}/content/${content.id}/brief`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        hook: 'What if we had unlimited clean energy?',
        targetAudience: 'Tech-curious viewers',
        coreTakeaway: 'Tokamaks use magnetic confinement to sustain plasma.',
        keyPoints: ['Deuterium-tritium fuel', 'Magnetic confinement', 'Deuterium-tritium fuel'],
        researchNotes: 'ITER milestone updates and net energy gain definitions.',
        sources: [
          {
            title: 'ITER Science Overview',
            url: 'https://www.iter.org/sci/whatisfusion',
            notes: 'Official fusion primer',
          },
        ],
        targetDurationSec: 90,
        tone: 'analytical',
        isReviewed: true,
      }),
    });
    const putBody = await putRes.json();
    assert.equal(putRes.status, 200);
    assert.equal(putBody.data.exists, true);
    assert.equal(putBody.data.tone, 'analytical');
    assert.equal(putBody.data.targetDurationSec, 90);
    assert.equal(putBody.data.isReviewed, true);
    assert.deepEqual(putBody.data.keyPoints, [
      'Deuterium-tritium fuel',
      'Magnetic confinement',
    ]);
    assert.equal(putBody.data.sources.length, 1);

    // Subsequent GET returns persisted brief
    const getRes = await fetch(`${baseUrl}/content/${content.id}/brief`, {
      headers,
    });
    const getBody = await getRes.json();
    assert.equal(getRes.status, 200);
    assert.equal(getBody.data.exists, true);
    assert.equal(getBody.data.hook, 'What if we had unlimited clean energy?');
  });

  it('enforces workspace isolation, soft-delete checks, and ObjectId validation', async () => {
    const userA = await setupContentItem('a@example.com', 'Studio A');
    const userB = await setupContentItem('b@example.com', 'Studio B');

    // Invalid ObjectId -> 400
    const badIdRes = await fetch(`${baseUrl}/content/not-an-id/brief`, {
      headers: userA.headers,
    });
    assert.equal(badIdRes.status, 400);

    // User B cannot read or update User A's brief
    const crossGet = await fetch(`${baseUrl}/content/${userA.content.id}/brief`, {
      headers: userB.headers,
    });
    assert.equal(crossGet.status, 404);

    const crossPut = await fetch(`${baseUrl}/content/${userA.content.id}/brief`, {
      method: 'PUT',
      headers: userB.headers,
      body: JSON.stringify({ hook: 'Cross-workspace attempt' }),
    });
    assert.equal(crossPut.status, 404);

    // Soft-delete User A's content -> brief endpoint returns 404
    await fetch(`${baseUrl}/content/${userA.content.id}`, {
      method: 'DELETE',
      headers: userA.headers,
    });

    const deletedGet = await fetch(`${baseUrl}/content/${userA.content.id}/brief`, {
      headers: userA.headers,
    });
    assert.equal(deletedGet.status, 404);
  });
});
