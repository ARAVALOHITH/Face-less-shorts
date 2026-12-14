import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.PORT = '5059';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_topics_test';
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
const { Topic } = await import('../src/modules/topics/topic.model.js');

describe('Topics Discovery & Promotion API', () => {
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
      Topic.deleteMany({}),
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
      Topic.deleteMany({}),
      Content.deleteMany({}),
      Category.deleteMany({}),
      RefreshToken.deleteMany({}),
      User.deleteMany({}),
      Workspace.deleteMany({}),
    ]);
    await disconnectDB();
  });

  async function createAuthenticatedUser(email, workspaceName) {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Creator',
        email,
        password: 'Password123',
        workspaceName,
      }),
    });
    const body = await res.json();
    return {
      token: body.data.accessToken,
      user: body.data.user,
      workspace: body.data.workspace,
    };
  }

  function authHeaders(token) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  }

  it('validates topic creation, keyword normalization, sourceUrl, and status transitions', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const cat = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'Technology' }),
        })
      ).json()
    ).data;

    // Invalid sourceUrl (javascript: protocol) -> 400
    const badUrl = await fetch(`${baseUrl}/topics`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Bad URL Topic',
        categoryId: cat.id,
        sourceUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badUrl.status, 400);

    // Valid creation with duplicate/mixed-case keywords
    const createRes = await fetch(`${baseUrl}/topics`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'How AI is changing software development',
        categoryId: cat.id,
        angle: 'Focus on developer productivity and code review',
        sourceType: 'manual',
        sourceUrl: 'https://example.com/ai-dev',
        trendScore: 85,
        keywords: [' AI ', 'Software', 'ai', 'Future'],
      }),
    });
    const created = (await createRes.json()).data;
    assert.equal(createRes.status, 201);
    assert.equal(created.status, 'discovered');
    assert.equal(created.trendScore, 85);
    assert.deepEqual(created.keywords, ['ai', 'software', 'future']);

    // Direct PATCH to converted must fail
    const badConvertedPatch = await fetch(`${baseUrl}/topics/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ status: 'converted' }),
    });
    assert.equal(badConvertedPatch.status, 400);

    // Valid status transitions: discovered -> shortlisted -> dismissed -> discovered
    const shortlistRes = await fetch(`${baseUrl}/topics/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ status: 'shortlisted' }),
    });
    assert.equal(shortlistRes.status, 200);
    assert.equal((await shortlistRes.json()).data.status, 'shortlisted');

    const dismissRes = await fetch(`${baseUrl}/topics/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ status: 'dismissed' }),
    });
    assert.equal(dismissRes.status, 200);

    // Cannot promote dismissed topic
    const promoteDismissed = await fetch(`${baseUrl}/topics/${created.id}/promote`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({}),
    });
    const promoteDismissedBody = await promoteDismissed.json();
    assert.equal(promoteDismissed.status, 400);
    assert.equal(promoteDismissedBody.code, 'TOPIC_DISMISSED');
  });

  it('promotes topics atomically, prevents concurrent duplicate promotions, and prohibits editing/deleting converted topics', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const cat = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'Science' }),
        })
      ).json()
    ).data;

    const topic = (
      await (
        await fetch(`${baseUrl}/topics`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({
            title: 'Quantum Error Correction Explained',
            categoryId: cat.id,
            angle: 'Visualizing surface codes',
            keywords: ['quantum', 'physics'],
            status: 'shortlisted',
          }),
        })
      ).json()
    ).data;

    // Simultaneous promotion race -> only 1 succeeds (201), the other gets 409
    const [res1, res2] = await Promise.all([
      fetch(`${baseUrl}/topics/${topic.id}/promote`, {
        method: 'POST',
        headers: authHeaders(userA.token),
        body: JSON.stringify({ priority: 'high', estimatedCostUsd: 4.5 }),
      }),
      fetch(`${baseUrl}/topics/${topic.id}/promote`, {
        method: 'POST',
        headers: authHeaders(userA.token),
        body: JSON.stringify({ priority: 'high', estimatedCostUsd: 4.5 }),
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const contentCount = await Content.countDocuments({ workspaceId: userA.workspace.id });
    assert.equal(contentCount, 1);

    // Editing converted topic is prohibited
    const editConverted = await fetch(`${baseUrl}/topics/${topic.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ title: 'Should Fail' }),
    });
    assert.equal(editConverted.status, 400);

    // Deleting converted topic is prohibited
    const deleteConverted = await fetch(`${baseUrl}/topics/${topic.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });
    const deleteConvertedBody = await deleteConverted.json();
    assert.equal(deleteConverted.status, 400);
    assert.equal(deleteConvertedBody.code, 'CANNOT_DELETE_CONVERTED_TOPIC');
  });

  it('validates promotion category overrides when original category becomes inactive', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const cat1 = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'Old Niche' }),
        })
      ).json()
    ).data;
    const cat2 = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'New Niche' }),
        })
      ).json()
    ).data;

    const topic = (
      await (
        await fetch(`${baseUrl}/topics`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({
            title: 'Topic in Soon-Inactive Category',
            categoryId: cat1.id,
          }),
        })
      ).json()
    ).data;

    // Deactivate cat1
    await fetch(`${baseUrl}/categories/${cat1.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });

    // Promote without override -> 400 INACTIVE_CATEGORY
    const failPromote = await fetch(`${baseUrl}/topics/${topic.id}/promote`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({}),
    });
    const failBody = await failPromote.json();
    assert.equal(failPromote.status, 400);
    assert.equal(failBody.code, 'INACTIVE_CATEGORY');

    // Promote with active cat2 override -> 201
    const okPromote = await fetch(`${baseUrl}/topics/${topic.id}/promote`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ categoryId: cat2.id }),
    });
    const okBody = await okPromote.json();
    assert.equal(okPromote.status, 201);
    assert.equal(okBody.data.content.categoryId, cat2.id);
    assert.equal(okBody.data.topic.categoryId, cat2.id);
  });

  it('enforces strict cross-workspace isolation on topics', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const userB = await createAuthenticatedUser('b@example.com', 'Studio B');

    const catB = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userB.token),
          body: JSON.stringify({ name: 'B Category' }),
        })
      ).json()
    ).data;

    const topicB = (
      await (
        await fetch(`${baseUrl}/topics`, {
          method: 'POST',
          headers: authHeaders(userB.token),
          body: JSON.stringify({
            title: 'Secret Workspace B Topic',
            categoryId: catB.id,
          }),
        })
      ).json()
    ).data;

    // User A cannot create topic using Workspace B category
    const crossCreate = await fetch(`${baseUrl}/topics`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Cross Workspace Attempt',
        categoryId: catB.id,
      }),
    });
    assert.equal(crossCreate.status, 404);

    // User A cannot read, update, delete, or promote User B's topic
    assert.equal(
      (await fetch(`${baseUrl}/topics/${topicB.id}`, { headers: authHeaders(userA.token) })).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/topics/${topicB.id}`, {
          method: 'PATCH',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ title: 'Hacked' }),
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/topics/${topicB.id}`, {
          method: 'DELETE',
          headers: authHeaders(userA.token),
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/topics/${topicB.id}/promote`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({}),
        })
      ).status,
      404
    );

    // Search in Workspace A never leaks Workspace B topics
    const searchA = await (
      await fetch(`${baseUrl}/topics?search=Secret`, { headers: authHeaders(userA.token) })
    ).json();
    assert.equal(searchA.data.length, 0);
  });
});
