import './helpers/mongo.js';

import fs from 'node:fs/promises';
import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { createApiClient } from './helpers/api.js';
import { seedCatalog } from './helpers/seed.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';

let server;
let api;
let authToken;
const uploadDir = process.env.UPLOAD_DIR;

test.before(async () => {
  await connectTestDB();
  await seedCatalog();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  api = createApiClient(`http://127.0.0.1:${server.address().port}/api`);
  const guest = await api.post('/auth/guest');
  authToken = guest.body.data.accessToken;
  api.setToken(authToken);
  await fs.mkdir(uploadDir, { recursive: true }).catch(() => {});
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
  await stopMongo();
});

async function upload(blob, filename, { auth = true } = {}) {
  const fd = new FormData();
  fd.append('image', blob, filename);
  const token = auth ? (await api.post('/auth/guest')).body.data.accessToken : null;
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/uploads/image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test('upload local : info, normalisation WebP, fichier stocke, suppression', async () => {
  const info = await api.get('/uploads/info');
  assert.equal(info.status, 200);
  assert.equal(info.body.data.driver, 'local');

  const jpeg = await sharp({
    create: {
      width: 2000,
      height: 1200,
      channels: 3,
      background: { r: 176, g: 141, b: 87, alpha: 1 },
    },
  })
    .jpeg()
    .toBuffer();

  const res = await upload(new Blob([jpeg], { type: 'image/jpeg' }), 'fond.jpg');
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.provider, 'local');
  assert.equal(res.body.data.format, 'webp');
  assert.ok(res.body.data.url.includes('/uploads/'));
  assert.ok(res.body.data.url.endsWith('.webp'));

  // Le fichier existe reellement sur le disque
  const files = await fs.readdir(uploadDir);
  assert.ok(files.includes(res.body.data.publicId), 'fichier webp stocke');

  // Suppression
  const del = await api.delete(
    `/uploads/image?publicId=${encodeURIComponent(res.body.data.publicId)}`,
  );
  assert.equal(del.status, 200);
  const remaining = await fs.readdir(uploadDir);
  assert.ok(!remaining.includes(res.body.data.publicId), 'fichier supprime');
});

test('upload refuse : type non image -> 400', async () => {
  const res = await upload(new Blob(['pas une image'], { type: 'text/plain' }), 'note.txt');
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_FILE_TYPE');
});

test('upload refuse : sans authentification -> 401', async () => {
  const jpeg = await sharp({
    create: { width: 100, height: 100, channels: 3, background: { r: 0, g: 0, b: 0 } },
  })
    .jpeg()
    .toBuffer();
  const res = await upload(new Blob([jpeg], { type: 'image/jpeg' }), 'x.jpg', { auth: false });
  assert.equal(res.status, 401);
});

test('upload refuse : fichier trop volumineux -> 400', async () => {
  const big = new Uint8Array(4 * 1024 * 1024); // 4 Mo > limite 3 Mo
  const res = await upload(new Blob([big], { type: 'image/jpeg' }), 'gros.jpg');
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'UPLOAD_ERROR');
});

async function uploadEventPoster(eventId, blob, filename, { rights = 'true', qr } = {}) {
  const fd = new FormData();
  fd.append('image', blob, filename);
  if (rights !== undefined) fd.append('rightsConfirmed', rights);
  if (qr !== undefined) fd.append('qr', JSON.stringify(qr));
  const res = await fetch(
    `http://127.0.0.1:${server.address().port}/api/events/${eventId}/poster`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: fd,
    },
  );
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function uploadPoster(eventId, blob, filename) {
  const fd = new FormData();
  fd.append('image', blob, filename);
  const res = await fetch(
    `http://127.0.0.1:${server.address().port}/api/events/${eventId}/main-image`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: fd,
    },
  );
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test('affiche : upload haute qualite, format preserve, remplacement et suppression', async () => {
  const created = await api.post('/events', {
    category: 'mariage',
    title: 'Affiche de test',
    date: '2026-09-01',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data.event._id;

  const png = await sharp({
    create: {
      width: 1200,
      height: 1800,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  const res = await uploadPoster(id, new Blob([png], { type: 'image/png' }), 'affiche.png');
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const mainImage = res.body.data.event.mainImage;
  assert.ok(mainImage.url.includes('/uploads/'), 'affiche stockee en local');
  assert.ok(mainImage.url.endsWith('.png'), 'format PNG preserve');

  // Proxy same-origin de l'affiche (bytes pour le canvas cote navigateur)
  const proxy = await fetch(
    `http://127.0.0.1:${server.address().port}/api/events/${id}/poster`,
    { headers: { Authorization: `Bearer ${authToken}` } },
  );
  assert.equal(proxy.status, 200);
  assert.equal(proxy.headers.get('content-type'), 'image/png');
  const bytes = Buffer.from(await proxy.arrayBuffer());
  assert.ok(bytes.length > 0, "octets de l'affiche recus");
  assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG', 'signature PNG');

  // Remplacement : l'ancien fichier est supprime du disque
  const oldPublicId = mainImage.publicId;
  const jpeg = await sharp({
    create: { width: 800, height: 1200, channels: 3, background: { r: 20, g: 20, b: 20 } },
  })
    .jpeg()
    .toBuffer();
  const replaced = await uploadPoster(id, new Blob([jpeg], { type: 'image/jpeg' }), 'affiche.jpg');
  assert.equal(replaced.status, 201, JSON.stringify(replaced.body));
  assert.ok(replaced.body.data.event.mainImage.url.endsWith('.jpeg'), 'format JPEG preserve');
  const files = await fs.readdir(uploadDir);
  assert.ok(!files.includes(oldPublicId), 'ancienne affiche supprimee');

  // Suppression
  const del = await api.delete(`/events/${id}/main-image`);
  assert.equal(del.status, 200);
  assert.equal(del.body.data.event.mainImage, undefined);

  await api.delete(`/events/${id}`);
});


test('affiche QR : import, composition, reglages, lecture et suppression', async () => {
  const created = await api.post('/events', {
    category: 'mariage',
    title: 'Affiche QR de test',
    date: '2026-10-01',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data.event._id;

  const png = await sharp({
    create: {
      width: 1200,
      height: 1800,
      channels: 4,
      background: { r: 245, g: 240, b: 230, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  const imported = await uploadEventPoster(
    id,
    new Blob([png], { type: 'image/png' }),
    'affiche-qr.png',
  );
  assert.equal(imported.status, 201, JSON.stringify(imported.body));
  const event = imported.body.data.event;
  assert.ok(event.poster.sourceUrl.includes('/uploads/'));
  assert.ok(event.poster.composedUrl.includes('/uploads/'));
  assert.equal(event.poster.mode, 'upload');
  assert.equal(event.mainImage.url, event.poster.sourceUrl);
  assert.equal(imported.body.data.posterQrReadable, true);

  const composed = await fetch(
    `http://127.0.0.1:${server.address().port}/api/events/${id}/poster/composed`,
    { headers: { Authorization: `Bearer ${authToken}` } },
  );
  assert.equal(composed.status, 200);
  assert.ok((await composed.arrayBuffer()).byteLength > 0);

  const updated = await api.put(`/events/${id}/poster`, {
    qr: { x: 0.1, y: 0.1, size: 0.2, position: 'custom', captionVisible: false },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.event.poster.qr.position, 'custom');
  assert.equal(updated.body.data.event.poster.qr.captionVisible, false);
  assert.equal(updated.body.data.posterQrReadable, true);

  const del = await api.delete(`/events/${id}/poster`);
  assert.equal(del.status, 200);
  assert.equal(del.body.data.event.poster, undefined);
  assert.equal(del.body.data.event.mainImage, undefined);

  await api.delete(`/events/${id}`);
});

test('affiche QR : droits obligatoires et toutes tailles acceptees', async () => {
  const created = await api.post('/events', {
    category: 'mariage',
    title: 'Affiche QR petite',
    date: '2026-11-01',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data.event._id;

  const valid = await sharp({
    create: { width: 900, height: 1200, channels: 3, background: '#FFFFFF' },
  })
    .png()
    .toBuffer();

  const noRights = await uploadEventPoster(
    id,
    new Blob([valid], { type: 'image/png' }),
    'sans-droits.png',
    { rights: 'false' },
  );
  assert.equal(noRights.status, 400);

  const tiny = await sharp({
    create: { width: 400, height: 500, channels: 3, background: '#FFFFFF' },
  })
    .png()
    .toBuffer();
  const small = await uploadEventPoster(
    id,
    new Blob([tiny], { type: 'image/png' }),
    'petite.png',
  );
  assert.equal(small.status, 201, JSON.stringify(small.body));
  assert.ok(small.body.data.event.poster.composedUrl.includes('/uploads/'));
  assert.equal(small.body.data.posterQrReadable, true, 'QR lisible apres agrandissement');

  await api.delete(`/events/${id}`);
});
