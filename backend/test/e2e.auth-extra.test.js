import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { createApiClient } from './helpers/api.js';
import { createLegacyGuestClient } from './helpers/accounts.js';
import { User } from '../src/models/User.js';
import {
  REFRESH_COOKIE,
  signRefreshToken,
  signAccessToken,
} from '../src/services/auth.service.js';

let server;
let baseUrl;

test.before(async () => {
  await connectTestDB();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
  await stopMongo();
});

test('POST /auth/signup : cree un compte "user" et ouvre une session', async () => {
  const api = createApiClient(baseUrl);
  const email = `inscrit-${Date.now()}@test.local`;
  const res = await api.post('/auth/signup', {
    firstName: 'Fatou',
    lastName: 'Ndiaye',
    email,
    password: 'Str0ng!Pass',
    phone: '781234567',
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.user.role, 'user');
  assert.equal(res.body.data.user.isGuest, false);
  assert.ok(res.body.data.accessToken);

  api.setToken(res.body.data.accessToken);
  const me = await api.get('/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.email, email);
});

test('POST /auth/signup : email deja pris -> 409', async () => {
  const api = createApiClient(baseUrl);
  const email = `dup-${Date.now()}@test.local`;
  const payload = {
    firstName: 'A',
    lastName: 'B',
    email,
    password: 'Str0ng!Pass',
  };
  const first = await api.post('/auth/signup', payload);
  assert.equal(first.status, 201);

  const second = await api.post('/auth/signup', payload);
  assert.equal(second.status, 409);
  assert.equal(second.body.code, 'EMAIL_TAKEN');
});

test('POST /auth/signup : mot de passe faible -> 400', async () => {
  const api = createApiClient(baseUrl);
  const res = await api.post('/auth/signup', {
    firstName: 'A',
    lastName: 'B',
    email: `weak-${Date.now()}@test.local`,
    password: 'faible',
  });
  assert.equal(res.status, 400);
});

test('POST /auth/logout : vide le cookie de session', async () => {
  const res = await fetch(`${baseUrl}/auth/logout`, { method: 'POST' });
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, /refresh/i);
});

test('POST /auth/refresh : sans cookie -> 401 NO_REFRESH_TOKEN', async () => {
  const res = await fetch(`${baseUrl}/auth/refresh`, { method: 'POST' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.code, 'NO_REFRESH_TOKEN');
});

test('POST /auth/refresh : avec cookie valide renvoie un nouvel access token', async () => {
  const email = `refresh-${Date.now()}@test.local`;
  const signup = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName: 'A', lastName: 'B', email, password: 'Str0ng!Pass' }),
  });
  assert.equal(signup.status, 201);
  const cookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie.includes('refresh'));

  const refresh = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(refresh.status, 200);
  const body = await refresh.json();
  assert.ok(body.data.accessToken);
  assert.equal(body.data.user.email, email);
});

test('POST /auth/resend-verification : exige une session', async () => {
  const anon = await fetch(`${baseUrl}/auth/resend-verification`, { method: 'POST' });
  assert.equal(anon.status, 401);

  const api = createApiClient(baseUrl);
  const signup = await api.post('/auth/signup', {
    firstName: 'A',
    lastName: 'B',
    email: `resend-${Date.now()}@test.local`,
    password: 'Str0ng!Pass',
  });
  api.setToken(signup.body.data.accessToken);

  // Le signup declenche deja un envoi best-effort : le renvoi immediat tombe
  // dans le cooldown anti-spam (429). Sinon, sans fournisseur configure, la
  // route repond honnetement 503 (voir e2e.email-health.test.js).
  const res = await api.post('/auth/resend-verification');
  assert.ok([200, 429, 503].includes(res.status), JSON.stringify(res.body));
});

test("POST /auth/guest : la creation de compte anonyme n'existe plus", async () => {
  const api = createApiClient(baseUrl);
  const res = await api.post('/auth/guest');
  assert.equal(res.status, 404);
});

test('POST /auth/login : un ancien compte anonyme ne peut pas ouvrir de session', async () => {
  const { email, password } = await createLegacyGuestClient(baseUrl);
  const api = createApiClient(baseUrl);
  const res = await api.post('/auth/login', { email, password });
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'ACCOUNT_REQUIRED');
});

test('POST /auth/refresh : un ancien compte anonyme ne peut pas renouveler sa session', async () => {
  const { user } = await createLegacyGuestClient(baseUrl);
  const res = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    headers: { Cookie: `${REFRESH_COOKIE}=${signRefreshToken(user)}` },
  });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.code, 'INVALID_SESSION');
});

test('routes evenements : un ancien compte anonyme est refuse', async () => {
  const { api } = await createLegacyGuestClient(baseUrl);
  const res = await api.post('/events', {
    category: 'graduation',
    title: 'Evenement interdit',
    details: { graduateName: 'Anonyme' },
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'ACCOUNT_REQUIRED');
});

test('admin : les anciens comptes anonymes sont exclus des stats et listes', async () => {
  const admin = createApiClient(baseUrl);
  const registered = await admin.post('/auth/register', {
    firstName: 'Admin',
    lastName: 'Guests',
    email: `admin-guests-${Date.now()}@test.local`,
    password: 'Str0ng!Pass',
  });
  assert.equal(registered.status, 201, JSON.stringify(registered.body));
  admin.setToken(registered.body.data.accessToken);

  const before = await admin.get('/admin/stats');
  assert.equal(before.status, 200);
  const usersBefore = before.body.data.stats.users;

  const { user: guest } = await createLegacyGuestClient(baseUrl);

  const after = await admin.get('/admin/stats');
  assert.equal(after.status, 200);
  assert.equal(after.body.data.stats.users, usersBefore);

  const list = await admin.get(`/admin/users?search=${encodeURIComponent(guest.email)}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.pagination.total, 0);
});

test('POST /events : refuse un compte non verifie puis accepte apres verification', async () => {
  const api = createApiClient(baseUrl);
  const email = `unverified-${Date.now()}@test.local`;
  const signup = await api.post('/auth/signup', {
    firstName: 'Non',
    lastName: 'Verifie',
    email,
    password: 'Str0ng!Pass',
  });
  assert.equal(signup.status, 201, JSON.stringify(signup.body));
  assert.equal(signup.body.data.user.emailVerified, false);
  api.setToken(signup.body.data.accessToken);

  const blocked = await api.post('/events', {});
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'EMAIL_NOT_VERIFIED');

  await User.updateOne({ email }, { $set: { emailVerified: true } });

  const allowed = await api.post('/events', {});
  assert.equal(allowed.status, 400);
  assert.equal(allowed.body.code, 'VALIDATION_ERROR');
});

test("GET /events : l'acces a l'espace est refuse tant que l'email n'est pas verifie", async () => {
  const api = createApiClient(baseUrl);
  const email = `unverified-space-${Date.now()}@test.local`;
  const signup = await api.post('/auth/signup', {
    firstName: 'Non',
    lastName: 'Verifie',
    email,
    password: 'Str0ng!Pass',
  });
  assert.equal(signup.status, 201, JSON.stringify(signup.body));
  api.setToken(signup.body.data.accessToken);

  const blocked = await api.get('/events');
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'EMAIL_NOT_VERIFIED');
});

test('POST /events/:id/duplicate : refuse un compte non verifie', async () => {
  const api = createApiClient(baseUrl);
  const email = `unverified-dup-${Date.now()}@test.local`;
  const signup = await api.post('/auth/signup', {
    firstName: 'Non',
    lastName: 'Verifie',
    email,
    password: 'Str0ng!Pass',
  });
  assert.equal(signup.status, 201, JSON.stringify(signup.body));
  api.setToken(signup.body.data.accessToken);

  const res = await api.post('/events/000000000000000000000000/duplicate');
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'EMAIL_NOT_VERIFIED');
});

test("POST /events : un administrateur non verifie n'est pas bloque par l'email", async () => {
  const email = `admin-unverified-${Date.now()}@test.local`;
  const adminUser = await User.create({
    firstName: 'Admin',
    lastName: 'NonVerifie',
    email,
    passwordHash: await User.hashPassword('Str0ng!Pass'),
    role: 'admin',
  });

  const api = createApiClient(baseUrl);
  api.setToken(signAccessToken(adminUser));

  const res = await api.post('/events', {});
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');

  const list = await api.get('/events');
  assert.equal(list.status, 200);
});
