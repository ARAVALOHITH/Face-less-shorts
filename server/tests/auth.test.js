import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

// Set deterministic test environment before importing app/env
process.env.NODE_ENV = 'test';
process.env.PORT = '5056';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/studioflow_auth_test';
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
const { assertWorkspaceAccess } = await import('../src/middleware/authenticate.js');
const { User } = await import('../src/modules/users/user.model.js');
const { Workspace } = await import('../src/modules/workspaces/workspace.model.js');
const { RefreshToken } = await import('../src/modules/auth/refreshToken.model.js');

function parseCookies(setCookieHeaders = []) {
  const jar = {};
  for (const raw of setCookieHeaders) {
    const [pair] = raw.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      const name = pair.slice(0, eqIndex).trim();
      const val = decodeURIComponent(pair.slice(eqIndex + 1).trim());
      jar[name] = val;
    }
  }
  return jar;
}

function buildCookieHeader(jar) {
  return Object.entries(jar)
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('; ');
}

describe('Auth & Workspace API', () => {
  let server;
  let baseUrl;

  before(async () => {
    await connectDB(process.env.MONGO_URI);
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
  });

  beforeEach(async () => {
    await Promise.all([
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
      RefreshToken.deleteMany({}),
      User.deleteMany({}),
      Workspace.deleteMany({}),
    ]);
    await disconnectDB();
  });

  async function registerUser(overrides = {}) {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex Creator',
        email: 'alex@example.com',
        password: 'Password123',
        workspaceName: 'Alex Studio',
        ...overrides,
      }),
    });
    const body = await res.json();
    const cookies = parseCookies(res.headers.getSetCookie());
    return { res, body, cookies };
  }

  it('registers a user with a workspace atomically and prevents duplicate email', async () => {
    const { res, body, cookies } = await registerUser();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.ok(body.data.accessToken);
    assert.equal(body.data.user.email, 'alex@example.com');
    assert.equal(body.data.user.role, 'owner');
    assert.equal(body.data.workspace.name, 'Alex Studio');
    assert.ok(cookies.refreshToken);
    assert.ok(cookies.csrfToken);

    const dup = await registerUser();
    assert.equal(dup.res.status, 409);
    assert.equal(dup.body.code, 'EMAIL_IN_USE');
  });

  it('protects /auth/me and accepts valid Bearer access token', async () => {
    const unauth = await fetch(`${baseUrl}/auth/me`);
    assert.equal(unauth.status, 401);

    const { body } = await registerUser();
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${body.data.accessToken}` },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.data.user.email, 'alex@example.com');
    assert.equal(meBody.data.workspace.name, 'Alex Studio');
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await registerUser();

    const badRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex@example.com',
        password: 'WrongPassword1',
      }),
    });
    assert.equal(badRes.status, 401);

    const okRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex@example.com',
        password: 'Password123',
      }),
    });
    const okBody = await okRes.json();
    const cookies = parseCookies(okRes.headers.getSetCookie());
    assert.equal(okRes.status, 200);
    assert.ok(okBody.data.accessToken);
    assert.ok(cookies.refreshToken);
    assert.ok(cookies.csrfToken);
  });

  it('enforces signed CSRF protection on /auth/refresh', async () => {
    const { cookies } = await registerUser();

    const missingCsrf = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: buildCookieHeader(cookies) },
    });
    assert.equal(missingCsrf.status, 403);

    const forgedCsrf = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `refreshToken=${cookies.refreshToken}; csrfToken=forged.token`,
        'X-CSRF-Token': 'forged.token',
      },
    });
    assert.equal(forgedCsrf.status, 403);
  });

  it('rotates refresh tokens and revokes entire family on token reuse', async () => {
    const { cookies: initialCookies } = await registerUser();

    // First valid rotation (T1 -> T2)
    const refresh1 = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(initialCookies),
        'X-CSRF-Token': initialCookies.csrfToken,
      },
    });
    const refresh1Body = await refresh1.json();
    const rotatedCookies = parseCookies(refresh1.headers.getSetCookie());
    assert.equal(refresh1.status, 200);
    assert.ok(refresh1Body.data.accessToken);
    assert.notEqual(rotatedCookies.refreshToken, initialCookies.refreshToken);

    // Second valid rotation (T2 -> T3) so T1's replacement is no longer active
    const refresh2 = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(rotatedCookies),
        'X-CSRF-Token': rotatedCookies.csrfToken,
      },
    });
    const rotated2Cookies = parseCookies(refresh2.headers.getSetCookie());
    assert.equal(refresh2.status, 200);

    // Replay old initial token T1 -> must detect genuine reuse and revoke family
    const reuseRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `refreshToken=${initialCookies.refreshToken}; csrfToken=${rotated2Cookies.csrfToken}`,
        'X-CSRF-Token': rotated2Cookies.csrfToken,
      },
    });
    const reuseBody = await reuseRes.json();
    assert.equal(reuseRes.status, 401);
    assert.equal(reuseBody.code, 'TOKEN_REUSE_DETECTED');

    // Latest rotated token T3 in the same family must now also be revoked
    const afterReuse = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(rotated2Cookies),
        'X-CSRF-Token': rotated2Cookies.csrfToken,
      },
    });
    assert.equal(afterReuse.status, 401);
  });

  it('handles simultaneous multi-tab refresh requests without revoking token family', async () => {
    const { cookies: initialCookies } = await registerUser();

    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: buildCookieHeader(initialCookies),
          'X-CSRF-Token': initialCookies.csrfToken,
        },
      }),
      fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: buildCookieHeader(initialCookies),
          'X-CSRF-Token': initialCookies.csrfToken,
        },
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const winnerRes = resA.status === 200 ? resA : resB;
    const winnerCookies = parseCookies(winnerRes.headers.getSetCookie());

    // Winner's rotated token must remain valid (family not revoked)
    const nextRefresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(winnerCookies),
        'X-CSRF-Token': winnerCookies.csrfToken,
      },
    });
    assert.equal(nextRefresh.status, 200);
  });

  it('enforces workspace isolation and blocks inactive workspaces', async () => {
    const userA = await registerUser({
      name: 'User A',
      email: 'usera@example.com',
      workspaceName: 'Workspace A',
    });
    const userB = await registerUser({
      name: 'User B',
      email: 'userb@example.com',
      workspaceName: 'Workspace B',
    });

    assert.notEqual(userA.body.data.workspace.id, userB.body.data.workspace.id);
    assert.throws(
      () => assertWorkspaceAccess(userB.body.data.workspace.id, userA.body.data.workspace.id),
      { code: 'WORKSPACE_FORBIDDEN', statusCode: 403 }
    );

    // Deactivate Workspace A
    await Workspace.updateOne(
      { _id: userA.body.data.workspace.id },
      { $set: { isActive: false } }
    );

    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${userA.body.data.accessToken}` },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 403);
    assert.equal(meBody.code, 'WORKSPACE_INACTIVE');

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'usera@example.com',
        password: 'Password123',
      }),
    });
    const loginBody = await loginRes.json();
    assert.equal(loginRes.status, 403);
    assert.equal(loginBody.code, 'WORKSPACE_INACTIVE');

    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(userA.cookies),
        'X-CSRF-Token': userA.cookies.csrfToken,
      },
    });
    assert.equal(refreshRes.status, 401);
  });

  it('logs out a single session and prevents subsequent refresh', async () => {
    const { cookies } = await registerUser();

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(cookies),
        'X-CSRF-Token': cookies.csrfToken,
      },
    });
    assert.equal(logoutRes.status, 200);

    const refreshAfterLogout = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(cookies),
        'X-CSRF-Token': cookies.csrfToken,
      },
    });
    assert.equal(refreshAfterLogout.status, 401);
  });

  it('logs out all devices and invalidates existing access tokens via tokenVersion', async () => {
    const { body, cookies } = await registerUser();

    const logoutAllRes = await fetch(`${baseUrl}/auth/logout-all`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${body.data.accessToken}`,
      },
    });
    assert.equal(logoutAllRes.status, 200);

    const meAfterLogoutAll = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${body.data.accessToken}` },
    });
    const meBody = await meAfterLogoutAll.json();
    assert.equal(meAfterLogoutAll.status, 401);
    assert.equal(meBody.code, 'TOKEN_REVOKED');

    const refreshAfterLogoutAll = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(cookies),
        'X-CSRF-Token': cookies.csrfToken,
      },
    });
    assert.equal(refreshAfterLogoutAll.status, 401);
  });

  it('updates user profile and enforces owner/admin authorization on workspace rename', async () => {
    const { body } = await registerUser();
    const token = body.data.accessToken;

    const profileRes = await fetch(`${baseUrl}/auth/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Alex Updated' }),
    });
    const profileBody = await profileRes.json();
    assert.equal(profileRes.status, 200);
    assert.equal(profileBody.data.user.name, 'Alex Updated');
    assert.equal(profileBody.data.user.passwordHash, undefined);

    const wsRes = await fetch(`${baseUrl}/workspaces/current`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Renamed Studio' }),
    });
    const wsBody = await wsRes.json();
    assert.equal(wsRes.status, 200);
    assert.equal(wsBody.data.workspace.name, 'Renamed Studio');

    // Demote user to editor and confirm workspace rename is forbidden
    await User.updateOne({ _id: body.data.user.id }, { $set: { role: 'editor' } });
    const forbiddenRes = await fetch(`${baseUrl}/workspaces/current`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Should Fail' }),
    });
    assert.equal(forbiddenRes.status, 403);
  });

  it('validates password change, invalidates old sessions, and continues current session', async () => {
    const { body: initialBody, cookies: initialCookies } = await registerUser();
    const oldAccessToken = initialBody.data.accessToken;

    // Weak new password -> 400
    const weakRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${oldAccessToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'Password123',
        newPassword: 'short',
      }),
    });
    assert.equal(weakRes.status, 400);

    // Wrong current password -> 400 INVALID_CURRENT_PASSWORD
    const wrongRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${oldAccessToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'WrongPassword1',
        newPassword: 'NewPassword456',
      }),
    });
    const wrongBody = await wrongRes.json();
    assert.equal(wrongRes.status, 400);
    assert.equal(wrongBody.code, 'INVALID_CURRENT_PASSWORD');

    // Valid password change -> rotates session & increments tokenVersion
    const changeRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${oldAccessToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'Password123',
        newPassword: 'NewPassword456',
      }),
    });
    const changeBody = await changeRes.json();
    const newCookies = parseCookies(changeRes.headers.getSetCookie());
    assert.equal(changeRes.status, 200);
    assert.ok(changeBody.data.accessToken);
    assert.notEqual(changeBody.data.accessToken, oldAccessToken);
    assert.ok(newCookies.refreshToken);
    assert.notEqual(newCookies.refreshToken, initialCookies.refreshToken);

    // Old access token must be rejected
    const oldMeRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${oldAccessToken}` },
    });
    const oldMeBody = await oldMeRes.json();
    assert.equal(oldMeRes.status, 401);
    assert.equal(oldMeBody.code, 'TOKEN_REVOKED');

    // Old refresh token must be rejected
    const oldRefreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(initialCookies),
        'X-CSRF-Token': initialCookies.csrfToken,
      },
    });
    assert.equal(oldRefreshRes.status, 401);

    // Current session continues cleanly with new accessToken & new refreshToken
    const newMeRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${changeBody.data.accessToken}` },
    });
    assert.equal(newMeRes.status, 200);

    const newRefreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: buildCookieHeader(newCookies),
        'X-CSRF-Token': newCookies.csrfToken,
      },
    });
    assert.equal(newRefreshRes.status, 200);

    // Login works with new password and fails with old password
    const oldLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'Password123' }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'NewPassword456' }),
    });
    assert.equal(newLoginRes.status, 200);

    // Reject same password on change-password
    const samePwRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${changeBody.data.accessToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'NewPassword456',
        newPassword: 'NewPassword456',
      }),
    });
    const samePwBody = await samePwRes.json();
    assert.equal(samePwRes.status, 400);
    assert.equal(samePwBody.code, 'SAME_PASSWORD');

    // Reject malformed JWT on protected route
    const badJwtRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: 'Bearer not.a.valid.jwt' },
    });
    const badJwtBody = await badJwtRes.json();
    assert.equal(badJwtRes.status, 401);
    assert.equal(badJwtBody.code, 'INVALID_ACCESS_TOKEN');
  });
});
