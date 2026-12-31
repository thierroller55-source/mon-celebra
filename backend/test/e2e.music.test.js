import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { seedCatalog } from './helpers/seed.js';
import { createUserClient } from './helpers/accounts.js';

let server;
let baseUrl;


/** Genere un WAV silencieux de la duree demandee (8 kHz, mono, 8 bits). */
function silentWav(seconds) {
  const sampleRate = 8000;
  const dataSize = sampleRate * seconds;
  const buffer = Buffer.alloc(44 + dataSize, 0);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  buffer.fill(128, 44);
  return buffer;
}

function fakeMp3() {
  const buffer = Buffer.alloc(160, 0);
  buffer.write('ID3', 0, 'ascii');
  buffer.writeUInt32BE(0, 6);
  return buffer;
}

function fakeM4a() {
  const buffer = Buffer.alloc(24, 0);
  buffer.writeUInt32BE(24, 0);
  buffer.write('ftyp', 4, 'ascii');
  buffer.write('M4A ', 8, 'ascii');
  buffer.write('M4A ', 16, 'ascii');
  return buffer;
}

async function postMusicFile(api, eventId, { buffer, filename, type, duration }) {
  const fd = new FormData();
  fd.append('audio', new Blob([buffer], { type }), filename);
  if (duration != null) fd.append('duration', String(duration));
  const res = await fetch(`${baseUrl}/events/${eventId}/music`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.getToken()}` },
    body: fd,
  });
  return { status: res.status, body: await res.json() };
}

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

test('musique : lien YouTube accepte comme apercu integre', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);
  const link = 'https://www.youtube.com/watch?v=abc123';

  const res = await api.post(`/events/${event._id}/music`, { url: link });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.event.settings.music.url, link);
  assert.equal(res.body.data.event.settings.music.provider, 'youtube');
  assert.equal(res.body.data.event.settings.music.available, true);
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

test('musique : un fichier de plus de 3 minutes est accepte sans coupure', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);
  const wav = silentWav(4 * 60);
  assert.ok(wav.length > 1.5 * 1024 * 1024, 'le fichier depasse l ancienne limite de 1,5 Mo');

  const fd = new FormData();
  fd.append('audio', new Blob([wav], { type: 'audio/wav' }), 'quatre-minutes.wav');
  fd.append('duration', '240');

  const res = await fetch(`${baseUrl}/events/${event._id}/music`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.getToken()}` },
    body: fd,
  });
  const body = await res.json();
  assert.equal(res.status, 201, JSON.stringify(body));
  assert.equal(body.data.event.settings.music.duration, 240);
  assert.ok(body.data.event.settings.music.url);

  const removed = await api.delete(`/events/${event._id}/music`);
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
});

test('musique : fichier M4A avec MIME generique iOS est accepte', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);

  const res = await postMusicFile(api, event._id, {
    buffer: fakeM4a(),
    filename: 'voice-memo.m4a',
    type: 'application/octet-stream',
    duration: 12,
  });

  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.event.settings.music.mimeType, 'audio/mp4');
  assert.equal(res.body.data.event.settings.music.filename, 'voice-memo.m4a');

  const published = await api.post(`/events/${event._id}/publish`);
  assert.equal(published.status, 200, JSON.stringify(published.body));
  const publicRes = await fetch(`${baseUrl}/public/events/${published.body.data.event.slug}`);
  assert.equal(publicRes.status, 200);
  const publicBody = await publicRes.json();
  assert.equal(publicBody.data.event.settings.music.mimeType, 'audio/mp4');
  assert.ok(publicBody.data.event.settings.music.url);
});

test('musique : un fichier renomme sans signature audio est refuse', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);

  const res = await postMusicFile(api, event._id, {
    buffer: Buffer.from('ceci n est pas un audio'),
    filename: 'faux.mp3',
    type: 'audio/mpeg',
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_AUDIO_FILE');
});

test('musique : extension non audio refusee meme avec MIME audio', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);

  const res = await postMusicFile(api, event._id, {
    buffer: fakeMp3(),
    filename: 'programme.exe',
    type: 'audio/mpeg',
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_AUDIO_TYPE');
});

test('musique : conteneur MP4 video renomme .m4a refuse', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makeEvent(api);
  const buffer = Buffer.alloc(24, 0);
  buffer.writeUInt32BE(24, 0);
  buffer.write('ftyp', 4, 'ascii');
  buffer.write('isom', 8, 'ascii');
  buffer.write('avc1', 16, 'ascii');

  const res = await postMusicFile(api, event._id, {
    buffer,
    filename: 'video-renomme.m4a',
    type: 'audio/mp4',
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_AUDIO_FILE');
});
