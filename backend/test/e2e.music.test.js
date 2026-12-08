import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { seedCatalog } from './helpers/seed.js';
import { createUserClient } from './helpers/accounts.js';

let server;
let baseUrl;

async function makeEvent(api) {
  const res = await api.post('/events', {
    category: 'graduation',
    title: `Musique ${Date.now()}`,
    details: { graduateName: 'Awa Diop' },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.event;
}

test.before(async () => {
  await connectTestDB();
  await seedCatalog();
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

test('musique : lien direct enregistre, expose publiquement puis supprime', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);
  const link = 'https://audio.invalid/invitation.mp3';

  const saved = await api.post(`/events/${event._id}/music`, {
    url: link,
    filename: 'invitation.mp3',
  });
  assert.equal(saved.status, 201, JSON.stringify(saved.body));
  assert.equal(saved.body.data.event.settings.music.url, link);
  assert.equal(saved.body.data.event.settings.music.provider, 'external');
  assert.equal(saved.body.data.event.settings.music.available, false);

  const published = await api.post(`/events/${event._id}/publish`);
  assert.equal(published.status, 200, JSON.stringify(published.body));

  const publicRes = await fetch(`${baseUrl}/public/events/${published.body.data.event.slug}`);
  assert.equal(publicRes.status, 200);
  const publicBody = await publicRes.json();
  assert.equal(publicBody.data.event.settings.music.url, link);

  const removed = await api.delete(`/events/${event._id}/music`);
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
  assert.ok(!removed.body.data.event.settings.music);
});

test('musique : lien YouTube refuse', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);

  const res = await api.post(`/events/${event._id}/music`, {
    url: 'https://www.youtube.com/watch?v=abc123',
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'AUDIO_LINK_NOT_DIRECT');
});

test('musique : seul le proprietaire peut la modifier', async () => {
  const { api: owner } = await createUserClient(baseUrl);
  const { api: other } = await createUserClient(baseUrl);
  const event = await makeEvent(owner);

  const res = await other.post(`/events/${event._id}/music`, {
    url: 'https://audio.invalid/song.mp3',
  });
  assert.equal(res.status, 403);
});
