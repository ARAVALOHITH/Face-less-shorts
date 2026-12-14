import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.PORT = '5058';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_core_test';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.LOG_LEVEL = 'error';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-at-least-32-characters-long';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_DAYS = '7';
process.env.CSRF_SECRET = 'test-csrf-secret-key-at-least-32-characters-long';
process.env.COOKIE_SAME_SITE = 'lax';
process.env.COOKIE_SECURE = 'false';

const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { createRateLimiter } = await import('../src/middleware/rateLimiter.js');
const { requestId } = await import('../src/middleware/requestId.js');

describe('Core Infrastructure, Health & Security Middleware', () => {
  let server;
  let baseUrl;

  before(async () => {
    await connectDB(process.env.MONGO_URI);
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('returns 200 on /health when database is connected and 503 when disconnected', async () => {
    const okRes = await fetch(`${baseUrl}/health`);
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okBody.data.database.connected, true);

    await disconnectDB();
    try {
      const downRes = await fetch(`${baseUrl}/health`);
      const downBody = await downRes.json();
      assert.equal(downRes.status, 503);
      assert.equal(downBody.code, 'SERVICE_UNAVAILABLE');
      assert.equal(downBody.data.database.connected, false);
    } finally {
      await connectDB(process.env.MONGO_URI);
    }
  });

  it('validates X-Request-Id header and regenerates invalid IDs', async () => {
    const validRes = await fetch(`${baseUrl}/health`, {
      headers: { 'X-Request-Id': 'client-trace-1234' },
    });
    assert.equal(validRes.headers.get('x-request-id'), 'client-trace-1234');

    const invalidRes = await fetch(`${baseUrl}/health`, {
      headers: { 'X-Request-Id': 'bad!' },
    });
    const regenerated = invalidRes.headers.get('x-request-id');
    assert.ok(regenerated);
    assert.notEqual(regenerated, 'bad!');
    assert.match(regenerated, /^[0-9a-f-]{36}$/i);
  });

  it('returns consistent JSON errors for 404, malformed JSON (400), and oversized payload (413)', async () => {
    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    const notFoundBody = await notFoundRes.json();
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundBody.success, false);
    assert.equal(notFoundBody.code, 'ROUTE_NOT_FOUND');

    const badJsonRes = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJsonBody.code, 'INVALID_JSON');

    const oversizedRes = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'x'.repeat(110_000) }),
    });
    const oversizedBody = await oversizedRes.json();
    assert.equal(oversizedRes.status, 413);
    assert.equal(oversizedBody.code, 'PAYLOAD_TOO_LARGE');
  });

  it('enforces configurable rate limiting with 429 JSON response', async () => {
    const limitedApp = express();
    limitedApp.use(requestId);
    limitedApp.use(createRateLimiter({ windowMs: 60_000, max: 2 }));
    limitedApp.get('/ping', (_req, res) => res.status(200).json({ ok: true }));

    const limitedServer = http.createServer(limitedApp);
    await new Promise((resolve) => limitedServer.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${limitedServer.address().port}/ping`;

    try {
      assert.equal((await fetch(url)).status, 200);
      assert.equal((await fetch(url)).status, 200);
      const blocked = await fetch(url);
      const blockedBody = await blocked.json();
      assert.equal(blocked.status, 429);
      assert.equal(blockedBody.code, 'RATE_LIMIT_EXCEEDED');
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});
