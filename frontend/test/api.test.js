import test from 'node:test';
import assert from 'node:assert/strict';

import {
  api,
  clearAccessToken,
  resolveApiBaseUrl,
  setAccessToken,
} from '../src/services/api.js';

const prodLocation = {
  origin: 'https://mon-celebra.vercel.app',
  hostname: 'mon-celebra.vercel.app',
};

const localLocation = {
  origin: 'http://localhost:5173',
  hostname: 'localhost',
};

test('sans VITE_API_URL, on utilise le proxy same-origin /api', () => {
  assert.equal(resolveApiBaseUrl(undefined, prodLocation), '/api');
  assert.equal(resolveApiBaseUrl('', prodLocation), '/api');
});

test('en production, une API cross-origin est remplacee par le proxy /api', () => {
  assert.equal(
    resolveApiBaseUrl('https://mon-celebra.onrender.com/api', prodLocation),
    '/api',
  );
});

test('en production, une API deja same-origin est conservee', () => {
  assert.equal(resolveApiBaseUrl('/api', prodLocation), '/api');
  assert.equal(
    resolveApiBaseUrl('https://mon-celebra.vercel.app/api', prodLocation),
    'https://mon-celebra.vercel.app/api',
  );
});

test('en local, VITE_API_URL cross-origin reste utilise pour tester Render', () => {
  assert.equal(
    resolveApiBaseUrl('https://mon-celebra.onrender.com/api', localLocation),
    'https://mon-celebra.onrender.com/api',
  );
});

test('une valeur invalide retombe sur le proxy same-origin', () => {
  assert.equal(resolveApiBaseUrl('http://[', prodLocation), '/api');
});

test('401 + refresh valide : rejoue la requete avec le nouveau token', async () => {
  const originalAdapter = api.defaults.adapter;
  const calls = [];
  const unauthorized = (config) => {
    const error = new Error('Unauthorized');
    error.config = config;
    error.response = { status: 401, data: {}, headers: {}, config };
    return error;
  };

  api.defaults.adapter = async (config) => {
    calls.push(`${config.method.toUpperCase()} ${config.url}`);
    if (config.url === '/auth/refresh') {
      return {
        data: { data: { accessToken: 'nouveau' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    }
    if (config.headers.Authorization !== 'Bearer nouveau') throw unauthorized(config);
    return {
      data: { data: { ok: true } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  };

  clearAccessToken();
  setAccessToken('ancien');

  try {
    const { data } = await api.get('/events');
    assert.deepEqual(data.data, { ok: true });
    assert.deepEqual(calls, ['GET /events', 'POST /auth/refresh', 'GET /events']);
  } finally {
    clearAccessToken();
    api.defaults.adapter = originalAdapter;
  }
});

test('401 + refresh indisponible : aucune session invite automatique', async () => {
  const originalAdapter = api.defaults.adapter;
  const calls = [];
  const unauthorized = (config) => {
    const error = new Error('Unauthorized');
    error.config = config;
    error.response = { status: 401, data: {}, headers: {}, config };
    return error;
  };

  api.defaults.adapter = async (config) => {
    calls.push(`${config.method.toUpperCase()} ${config.url}`);
    throw unauthorized(config);
  };

  clearAccessToken();
  setAccessToken('ancien');

  try {
    await assert.rejects(() => api.get('/events'));
    assert.deepEqual(calls, ['GET /events', 'POST /auth/refresh']);
  } finally {
    clearAccessToken();
    api.defaults.adapter = originalAdapter;
  }
});
