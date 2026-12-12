import test from 'node:test';
import assert from 'node:assert/strict';

// Doit etre defini AVANT le chargement de src/config/env.js.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/origin-test';
process.env.JWT_SECRET = 'test-jwt-secret-1234567890';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-1234567890';
process.env.CLIENT_URL =
  'http://localhost:5173,https://mon-celebra.vercel.app';
process.env.BREVO_API_KEY = '';

const { default: app } = await import('../src/app.js');
const { isAllowedOrigin } = await import('../src/config/origins.js');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('origine : accepte la liste CLIENT_URL et normalise le slash final', () => {
  assert.equal(isAllowedOrigin('http://localhost:5173'), true);
  assert.equal(isAllowedOrigin('https://mon-celebra.vercel.app'), true);
  assert.equal(isAllowedOrigin('https://mon-celebra.vercel.app/'), true);
});

test('origine : accepte tout localhost/127.0.0.1 en developpement', () => {
  assert.equal(isAllowedOrigin('http://localhost:5199'), true);
  assert.equal(isAllowedOrigin('http://127.0.0.1:4321'), true);
});

test('origine : accepte les previews Vercel du meme projet', () => {
  assert.equal(
    isAllowedOrigin('https://mon-celebra-git-main-team.vercel.app'),
    true,
  );
  assert.equal(
    isAllowedOrigin('https://mon-celebra-abc123-team.vercel.app'),
    true,
  );
});

test('origine : refuse les domaines inconnus', () => {
  assert.equal(isAllowedOrigin('https://evil.example.com'), false);
  assert.equal(isAllowedOrigin('https://un-autre-projet.vercel.app'), false);
  assert.equal(isAllowedOrigin('https://moncelebra.com'), false);
  assert.equal(isAllowedOrigin(''), false);
});

test('POST /auth/signup : origine inconnue -> 403 ORIGIN_DENIED', async () => {
  const res = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://evil.example.com',
    },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.code, 'ORIGIN_DENIED');
});

test('POST /auth/signup : preview Vercel acceptee (passe la validation)', async () => {
  const res = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://mon-celebra-preview-abc.vercel.app',
    },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.code, 'VALIDATION_ERROR');
});
