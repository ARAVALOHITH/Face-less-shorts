import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.PORT = '5057';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_content_test';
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

describe('Categories & Content Foundation API', () => {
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

  it('creates categories with backend slugs, blocks duplicate workspace slugs, and soft-deactivates', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const userB = await createAuthenticatedUser('b@example.com', 'Studio B');

    const createRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        name: 'Tech & AI',
        description: 'AI and software deep dives',
        color: '#4f46e5',
      }),
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(created.data.slug, 'tech-ai');
    assert.equal(created.data.isActive, true);

    // Duplicate slug in same workspace -> 409
    const dupRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ name: 'Tech   AI' }),
    });
    const dupBody = await dupRes.json();
    assert.equal(dupRes.status, 409);
    assert.equal(dupBody.code, 'CATEGORY_ALREADY_EXISTS');

    // Same name in different workspace -> 201
    const otherWsRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userB.token),
      body: JSON.stringify({ name: 'Tech & AI' }),
    });
    assert.equal(otherWsRes.status, 201);

    // Soft-deactivate category
    const delRes = await fetch(`${baseUrl}/categories/${created.data.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });
    const delBody = await delRes.json();
    assert.equal(delRes.status, 200);
    assert.equal(delBody.data.isActive, false);

    // Creating content in an inactive category must fail
    const inactiveContentRes = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Blocked Video Idea',
        categoryId: created.data.id,
      }),
    });
    const inactiveContentBody = await inactiveContentRes.json();
    assert.equal(inactiveContentRes.status, 400);
    assert.equal(inactiveContentBody.code, 'INACTIVE_CATEGORY');
  });

  it('validates invalid ObjectIds, sort allowlist, and pagination caps', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');

    const badIdRes = await fetch(`${baseUrl}/content/not-an-object-id`, {
      headers: authHeaders(userA.token),
    });
    assert.equal(badIdRes.status, 400);

    const badSortRes = await fetch(`${baseUrl}/content?sortBy=ownerId`, {
      headers: authHeaders(userA.token),
    });
    assert.equal(badSortRes.status, 400);

    const badLimitRes = await fetch(`${baseUrl}/content?limit=150`, {
      headers: authHeaders(userA.token),
    });
    assert.equal(badLimitRes.status, 400);
  });

  it('enforces explicit stage transitions, soft-delete visibility, search, and summary', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');

    const catRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ name: 'Science Explained', color: '#0ea5e9' }),
    });
    const cat = (await catRes.json()).data;

    // Create 2 content items
    const item1Res = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Solid-State Batteries 2028',
        categoryId: cat.id,
        topicSummary: 'Why energy density is jumping',
        tags: ['ev', 'batteries'],
        priority: 'high',
        estimatedCostUsd: 3.5,
      }),
    });
    const item1 = (await item1Res.json()).data;
    assert.equal(item1Res.status, 201);
    assert.equal(item1.stage, 'idea');
    assert.equal(item1.status, 'draft');

    const item2Res = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Deep Sea Hydrothermal Vents',
        categoryId: cat.id,
        estimatedCostUsd: 1.5,
      }),
    });
    const item2 = (await item2Res.json()).data;
    assert.equal(item2Res.status, 201);

    // Invalid stage transition: idea -> published
    const badTransition = await fetch(`${baseUrl}/content/${item1.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ stage: 'published' }),
    });
    const badTransitionBody = await badTransition.json();
    assert.equal(badTransition.status, 400);
    assert.equal(badTransitionBody.code, 'INVALID_STAGE_TRANSITION');

    // Valid stage transition: idea -> research
    const goodTransition = await fetch(`${baseUrl}/content/${item1.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ stage: 'research', status: 'in_progress' }),
    });
    const goodTransitionBody = await goodTransition.json();
    assert.equal(goodTransition.status, 200);
    assert.equal(goodTransitionBody.data.stage, 'research');
    assert.equal(goodTransitionBody.data.status, 'in_progress');

    // Search & pagination
    const searchRes = await fetch(`${baseUrl}/content?search=Batteries&page=1&limit=5`, {
      headers: authHeaders(userA.token),
    });
    const searchBody = await searchRes.json();
    assert.equal(searchRes.status, 200);
    assert.equal(searchBody.data.length, 1);
    assert.equal(searchBody.data[0].id, item1.id);
    assert.equal(searchBody.meta.total, 1);

    // Soft-delete item2 -> excluded from list, getById, and summary
    const delRes = await fetch(`${baseUrl}/content/${item2.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });
    assert.equal(delRes.status, 200);

    const getDeletedRes = await fetch(`${baseUrl}/content/${item2.id}`, {
      headers: authHeaders(userA.token),
    });
    assert.equal(getDeletedRes.status, 404);

    const summaryRes = await fetch(`${baseUrl}/content/summary`, {
      headers: authHeaders(userA.token),
    });
    const summaryBody = await summaryRes.json();
    assert.equal(summaryRes.status, 200);
    assert.equal(summaryBody.data.kpis.totalItems, 1);
    assert.equal(summaryBody.data.kpis.activeItems, 1);
    assert.equal(summaryBody.data.kpis.estimatedCostUsd, 3.5);
    assert.equal(summaryBody.data.byCategory[0].count, 1);
  });

  it('enforces strict cross-workspace isolation on categories, content, and search', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const userB = await createAuthenticatedUser('b@example.com', 'Studio B');

    const catBRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userB.token),
      body: JSON.stringify({ name: 'Private B Category' }),
    });
    const catB = (await catBRes.json()).data;

    const contentBRes = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userB.token),
      body: JSON.stringify({
        title: 'Secret Workspace B Content',
        categoryId: catB.id,
      }),
    });
    const contentB = (await contentBRes.json()).data;

    // User A cannot create content referencing User B's category
    const crossCatAssign = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Attempt Cross-Workspace Category',
        categoryId: catB.id,
      }),
    });
    assert.equal(crossCatAssign.status, 404);

    // User A cannot read, update, or delete User B's content or category
    const readB = await fetch(`${baseUrl}/content/${contentB.id}`, {
      headers: authHeaders(userA.token),
    });
    assert.equal(readB.status, 404);

    const patchB = await fetch(`${baseUrl}/content/${contentB.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ title: 'Hacked' }),
    });
    assert.equal(patchB.status, 404);

    const delCatB = await fetch(`${baseUrl}/categories/${catB.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });
    assert.equal(delCatB.status, 404);

    // Search in Workspace A never leaks Workspace B items
    const searchA = await fetch(`${baseUrl}/content?search=Secret`, {
      headers: authHeaders(userA.token),
    });
    const searchABody = await searchA.json();
    assert.equal(searchABody.data.length, 0);
  });

  it('restricts initial content stage, supports sorting/filtering, and computes zero-filled UTC weeklyTrend', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const userB = await createAuthenticatedUser('b@example.com', 'Studio B');

    const catARes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ name: 'Tech & AI' }),
    });
    const catA = (await catARes.json()).data;

    const catBRes = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(userB.token),
      body: JSON.stringify({ name: 'Other WS' }),
    });
    const catB = (await catBRes.json()).data;

    // Reject creating content directly in 'published' stage
    const badInitialStage = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Bypass Workflow',
        categoryId: catA.id,
        stage: 'published',
      }),
    });
    assert.equal(badInitialStage.status, 400);

    // Accept 'script' as initial stage
    const scriptItemRes = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Expensive Script Item',
        categoryId: catA.id,
        stage: 'script',
        status: 'in_progress',
        estimatedCostUsd: 12.5,
      }),
    });
    const scriptItem = (await scriptItemRes.json()).data;
    assert.equal(scriptItemRes.status, 201);
    assert.equal(scriptItem.stage, 'script');

    // Create a cheaper item and backdate it by 14 days (2 UTC weeks ago)
    const olderItemRes = await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userA.token),
      body: JSON.stringify({
        title: 'Older Cheap Idea',
        categoryId: catA.id,
        stage: 'idea',
        status: 'draft',
        estimatedCostUsd: 2.0,
      }),
    });
    const olderItem = (await olderItemRes.json()).data;
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    await Content.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(olderItem.id) },
      { $set: { createdAt: twoWeeksAgo } }
    );

    // Create item in Workspace B to confirm summary isolation
    await fetch(`${baseUrl}/content`, {
      method: 'POST',
      headers: authHeaders(userB.token),
      body: JSON.stringify({
        title: 'Workspace B Item',
        categoryId: catB.id,
        estimatedCostUsd: 99.0,
      }),
    });

    // Test sorting ascending by estimatedCostUsd
    const sortAscRes = await fetch(
      `${baseUrl}/content?sortBy=estimatedCostUsd&sortOrder=asc`,
      { headers: authHeaders(userA.token) }
    );
    const sortAscBody = await sortAscRes.json();
    assert.equal(sortAscRes.status, 200);
    assert.equal(sortAscBody.data[0].id, olderItem.id);
    assert.equal(sortAscBody.data[1].id, scriptItem.id);

    // Test combined filtering (stage + status + categoryId + search)
    const comboRes = await fetch(
      `${baseUrl}/content?stage=script&status=in_progress&categoryId=${catA.id}&search=Expensive`,
      { headers: authHeaders(userA.token) }
    );
    const comboBody = await comboRes.json();
    assert.equal(comboRes.status, 200);
    assert.equal(comboBody.data.length, 1);
    assert.equal(comboBody.data[0].id, scriptItem.id);

    // Verify 4 zero-filled weeklyTrend buckets scoped strictly to Workspace A
    const summaryRes = await fetch(`${baseUrl}/content/summary`, {
      headers: authHeaders(userA.token),
    });
    const summaryBody = await summaryRes.json();
    assert.equal(summaryRes.status, 200);
    const trend = summaryBody.data.weeklyTrend;
    assert.equal(trend.length, 4);
    assert.equal(trend[1].created, 1);
    assert.equal(trend[1].estimatedCost, 2);
    assert.equal(trend[3].created, 1);
    assert.equal(trend[3].estimatedCost, 12.5);
    assert.equal(trend[0].created, 0);
    assert.equal(trend[2].created, 0);
  });

  it('tracks publishedAt independently from createdAt and blocks inactive category reassignment', async () => {
    const userA = await createAuthenticatedUser('a@example.com', 'Studio A');
    const userB = await createAuthenticatedUser('b@example.com', 'Studio B');

    const cat1 = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'Science' }),
        })
      ).json()
    ).data;

    const cat2 = (
      await (
        await fetch(`${baseUrl}/categories`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({ name: 'History' }),
        })
      ).json()
    ).data;

    // Duplicate slug on PATCH /categories/:id -> 409
    const dupPatch = await fetch(`${baseUrl}/categories/${cat2.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ name: 'Science' }),
    });
    assert.equal(dupPatch.status, 409);

    // Cross-workspace PATCH /categories/:id -> 404
    const crossPatch = await fetch(`${baseUrl}/categories/${cat2.id}`, {
      method: 'PATCH',
      headers: authHeaders(userB.token),
      body: JSON.stringify({ name: 'Hijacked' }),
    });
    assert.equal(crossPatch.status, 404);

    // Deactivate cat2 -> PATCH /content/:id assigning cat2 must fail (400 INACTIVE_CATEGORY)
    await fetch(`${baseUrl}/categories/${cat2.id}`, {
      method: 'DELETE',
      headers: authHeaders(userA.token),
    });

    const item = (
      await (
        await fetch(`${baseUrl}/content`, {
          method: 'POST',
          headers: authHeaders(userA.token),
          body: JSON.stringify({
            title: 'Old Idea Published Today',
            categoryId: cat1.id,
            stage: 'script',
          }),
        })
      ).json()
    ).data;
    assert.equal(item.publishedAt, null);

    const badReassign = await fetch(`${baseUrl}/content/${item.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ categoryId: cat2.id }),
    });
    const badReassignBody = await badReassign.json();
    assert.equal(badReassign.status, 400);
    assert.equal(badReassignBody.code, 'INACTIVE_CATEGORY');

    // Backdate createdAt to 2 weeks ago, then walk stage through to published TODAY
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    await Content.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(item.id) },
      { $set: { createdAt: twoWeeksAgo } }
    );

    for (const nextStage of ['storyboard', 'assets', 'rendering', 'review', 'approved', 'published']) {
      const stepRes = await fetch(`${baseUrl}/content/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders(userA.token),
        body: JSON.stringify({ stage: nextStage }),
      });
      assert.equal(stepRes.status, 200);
    }

    const publishedItem = (
      await (
        await fetch(`${baseUrl}/content/${item.id}`, {
          headers: authHeaders(userA.token),
        })
      ).json()
    ).data;
    assert.ok(publishedItem.publishedAt);

    // Summary: created is in week[1] (2 weeks ago), while published is in week[3] (this week)
    const summary = (
      await (
        await fetch(`${baseUrl}/content/summary`, {
          headers: authHeaders(userA.token),
        })
      ).json()
    ).data;
    assert.equal(summary.weeklyTrend[1].created, 1);
    assert.equal(summary.weeklyTrend[1].published, 0);
    assert.equal(summary.weeklyTrend[3].created, 0);
    assert.equal(summary.weeklyTrend[3].published, 1);

    // Archiving preserves original publishedAt
    const archiveRes = await fetch(`${baseUrl}/content/${item.id}`, {
      method: 'PATCH',
      headers: authHeaders(userA.token),
      body: JSON.stringify({ stage: 'archived' }),
    });
    const archivedItem = (await archiveRes.json()).data;
    assert.equal(archivedItem.publishedAt, publishedItem.publishedAt);
  });
});
