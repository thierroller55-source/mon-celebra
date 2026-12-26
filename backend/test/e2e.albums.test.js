import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import app from '../src/app.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { seedCatalog } from './helpers/seed.js';
import { createApiClient } from './helpers/api.js';
import { createUserClient } from './helpers/accounts.js';
import { Event } from '../src/models/Event.js';
import { User } from '../src/models/User.js';

let server;
let baseUrl;
let admin;

async function pngBuffer(color = { r: 190, g: 150, b: 90 }) {
  return sharp({
    create: { width: 8, height: 8, channels: 3, background: color },
  }).png().toBuffer();
}

function photoForm(files) {
  const form = new FormData();
  for (const [index, buffer] of files.entries()) {
    form.append(
      'photos',
      new Blob([buffer], { type: 'image/png' }),
      `photo-${index + 1}.png`,
    );
  }
  return form;
}

async function uploadPhotos(token, albumId, files) {
  const res = await fetch(`${baseUrl}/albums/${albumId}/photos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: photoForm(files),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test.before(async () => {
  await connectTestDB();
  await seedCatalog();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  admin = createApiClient(baseUrl);
  const registered = await admin.post('/auth/register', {
    firstName: 'Admin',
    lastName: 'Albums',
    email: `admin-albums-${Date.now()}@test.moncelebra.local`,
    password: 'Str0ng!Pass',
  });
  assert.equal(registered.status, 201);
  await User.updateOne({ _id: registered.body.data.user._id }, { $set: { role: 'admin' } });
  admin.setToken(registered.body.data.accessToken);
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
  await stopMongo();
});

test('album : creation, photos, couverture, reorganisation, page publique et telechargements', async () => {
  const { api, user } = await createUserClient(baseUrl);
  const created = await api.post('/albums', {
    name: 'Mariage de Awa',
    description: 'Les plus beaux souvenirs',
    date: '2026-06-15',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const album = created.body.data.album;
  assert.equal(album.quota.limit, 30);
  assert.equal(album.quota.used, 0);
  assert.equal(album.quota.remaining, 30);
  assert.ok(album.slug.startsWith('mariage-de-awa-'));
  assert.equal(album.photoCount, 0);

  const upload = await uploadPhotos(
    api.getToken(),
    album._id,
    await Promise.all([pngBuffer(), pngBuffer({ r: 100, g: 100, b: 200 }), pngBuffer({ r: 50, g: 180, b: 80 })]),
  );
  assert.equal(upload.status, 201, JSON.stringify(upload.body));
  assert.equal(upload.body.data.added, 3);
  const photos = upload.body.data.album.photos;
  assert.equal(photos.length, 3);
  assert.equal(String(upload.body.data.album.coverPhoto._id), String(photos[0]._id));
  assert.ok(
    photos.every((p) => p.publicId.includes(`users/${user._id}/albums/${album._id}`)),
    `stockage organise user/album: ${JSON.stringify(photos.map((p) => p.publicId))}`,
  );

  // Reorganisation + choix de la couverture
  const reversed = [photos[2]._id, photos[1]._id, photos[0]._id];
  const reordered = await api.put(`/albums/${album._id}/photos/reorder`, { photoIds: reversed });
  assert.equal(reordered.status, 200, JSON.stringify(reordered.body));
  assert.deepEqual(
    reordered.body.data.album.photos.map((p) => String(p._id)),
    reversed.map(String),
  );
  const cover = await api.patch(`/albums/${album._id}`, { coverPhotoId: photos[2]._id });
  assert.equal(cover.status, 200);
  assert.equal(String(cover.body.data.album.coverPhoto._id), String(photos[2]._id));

  // Lecture privee et publique sans compte
  const mine = await api.get(`/albums/${album._id}`);
  assert.equal(mine.status, 200);
  assert.equal(mine.body.data.album.quota.used, 3);

  const pub = await createApiClient(baseUrl);
  const publicRes = await pub.get(`/public/albums/${album.slug}`);
  assert.equal(publicRes.status, 200, JSON.stringify(publicRes.body));
  assert.equal(publicRes.body.data.album.photos.length, 3);
  assert.equal(publicRes.body.data.album.views, 1);
  assert.equal(publicRes.body.data.album.accessCodeHash, undefined);

  const single = await fetch(`${baseUrl}/public/albums/${album.slug}/photos/${photos[0]._id}/download`);
  assert.equal(single.status, 200);
  assert.match(single.headers.get('content-disposition') || '', /attachment/);
  assert.ok((await single.arrayBuffer()).byteLength > 0);

  const zip = await fetch(`${baseUrl}/public/albums/${album.slug}/download`);
  assert.equal(zip.status, 200);
  assert.match(zip.headers.get('content-type') || '', /application\/zip/);
  const zipBytes = Buffer.from(await zip.arrayBuffer());
  assert.equal(zipBytes.readUInt32LE(0), 0x04034b50, 'en-tete ZIP valide');

  // Suppression d'une photo + recalcul couverture et quota
  const removed = await api.delete(`/albums/${album._id}/photos/${photos[2]._id}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.quota.used, 2);
  assert.equal(removed.body.data.album.photos.length, 2);
});

test('album : protection par code, desactivation et isolation du proprietaire', async () => {
  const { api } = await createUserClient(baseUrl);
  const { api: other } = await createUserClient(baseUrl);

  const created = await api.post('/albums', {
    name: 'Album prive',
    isProtected: true,
    accessCode: '2468',
  });
  assert.equal(created.status, 201);
  const album = created.body.data.album;

  const stranger = await other.get(`/albums/${album._id}`);
  assert.equal(stranger.status, 403);
  const strangerPatch = await other.patch(`/albums/${album._id}`, { name: 'Pirate' });
  assert.equal(strangerPatch.status, 403);
  const strangerUpload = await uploadPhotos(other.getToken(), album._id, [await pngBuffer()]);
  assert.equal(strangerUpload.status, 403);
  const strangerDelete = await other.delete(`/albums/${album._id}`);
  assert.equal(strangerDelete.status, 403);

  const pub = createApiClient(baseUrl);
  const blocked = await pub.get(`/public/albums/${album.slug}`);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'ACCESS_CODE_REQUIRED');

  const allowed = await pub.get(`/public/albums/${album.slug}?code=2468`);
  assert.equal(allowed.status, 200);
  const wrong = await pub.get(`/public/albums/${album.slug}?code=0000`);
  assert.equal(wrong.status, 403);

  const disabled = await api.patch(`/albums/${album._id}`, { isActive: false });
  assert.equal(disabled.status, 200, JSON.stringify(disabled.body));
  const off = await pub.get(`/public/albums/${album.slug}?code=2468`);
  assert.equal(off.status, 404);

  const reactivated = await api.patch(`/albums/${album._id}`, { isActive: true, isProtected: false });
  assert.equal(reactivated.status, 200);
  const on = await pub.get(`/public/albums/${album.slug}`);
  assert.equal(on.status, 200);
});

test('quota album : 30 gratuit / 50 Pass Evenement / 100 Pro, sans supprimer les photos existantes', async () => {
  const { api, user } = await createUserClient(baseUrl);
  const first = (await api.post('/albums', { name: 'Album A' })).body.data.album;
  const second = (await api.post('/albums', { name: 'Album B' })).body.data.album;

  const batch = await Promise.all(Array.from({ length: 10 }, () => pngBuffer()));
  // Le quota s'applique au compte entier : 30 photos reparties sur 2 albums.
  for (const [albumId, times] of [[first._id, 2], [second._id, 1]]) {
    for (let i = 0; i < times; i += 1) {
      const res = await uploadPhotos(api.getToken(), albumId, batch);
      assert.equal(res.status, 201, JSON.stringify(res.body));
    }
  }
  const full = await api.get(`/albums/${first._id}`);
  assert.equal(full.body.data.album.quota.used, 30);
  assert.equal(full.body.data.album.quota.remaining, 0);
  assert.equal(full.body.data.album.photos.length, 20);

  const blocked = await uploadPhotos(api.getToken(), first._id, [await pngBuffer()]);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'PLAN_LIMIT_ALBUM_PHOTOS');
  assert.equal(blocked.body.details?.quota?.used, 30);

  // Pass Evenement sur un evenement du compte -> 50 photos
  const event = await api.post('/events', {
    category: 'graduation',
    title: 'Soiree Pass',
    details: { graduateName: 'A' },
  });
  assert.equal(event.status, 201);
  await Event.updateOne(
    { _id: event.body.data.event._id },
    { $set: { plan: 'event_pass', premiumUntil: new Date(Date.now() + 86400000 * 30) } },
  );
  const passQuota = await api.get(`/albums/${first._id}`);
  assert.equal(passQuota.body.data.album.quota.plan, 'event_pass');
  assert.equal(passQuota.body.data.album.quota.limit, 50);

  // Ajout de 20 photos -> total 50, puis blocage
  for (let i = 0; i < 2; i += 1) {
    const res = await uploadPhotos(api.getToken(), first._id, batch);
    assert.equal(res.status, 201, JSON.stringify(res.body));
  }
  const passFull = await uploadPhotos(api.getToken(), first._id, [await pngBuffer()]);
  assert.equal(passFull.status, 403);
  assert.equal(passFull.body.code, 'PLAN_LIMIT_ALBUM_PHOTOS');

  // Upgrade Pro -> 100, puis downgrade : les photos restent intactes
  const activate = await admin.post('/admin/plans/activate', {
    userId: user._id,
    planRequested: 'pro',
    durationMonths: 12,
  });
  assert.equal(activate.status, 200, JSON.stringify(activate.body));
  const proQuota = await api.get(`/albums/${first._id}`);
  assert.equal(proQuota.body.data.album.quota.plan, 'pro');
  assert.equal(proQuota.body.data.album.quota.limit, 100);
  const proUpload = await uploadPhotos(api.getToken(), first._id, await Promise.all([pngBuffer(), pngBuffer()]));
  assert.equal(proUpload.status, 201);
  assert.equal(proUpload.body.data.quota.used, 52);

  // Expire le Pass Evenement puis repasse le compte en gratuit
  await Event.updateOne({ _id: event.body.data.event._id }, { $set: { plan: 'free', premiumUntil: null } });
  const downgrade = await admin.patch(`/admin/users/${user._id}/plan`, { plan: 'free' });
  assert.equal(downgrade.status, 200);
  const afterDowngrade = await api.get(`/albums/${first._id}`);
  assert.equal(afterDowngrade.body.data.album.quota.limit, 30);
  assert.equal(afterDowngrade.body.data.album.quota.used, 52);
  assert.equal(afterDowngrade.body.data.album.photos.length, 42);
  const blockedAfter = await uploadPhotos(api.getToken(), first._id, [await pngBuffer()]);
  assert.equal(blockedAfter.status, 403);
  assert.equal(blockedAfter.body.code, 'PLAN_LIMIT_ALBUM_PHOTOS');
});

test('admin : liste, recherche, desactivation et suppression des albums', async () => {
  const { api, user } = await createUserClient(baseUrl);
  const album = (
    await api.post('/albums', { name: 'Album admin visible', description: 'Test back-office' })
  ).body.data.album;
  const upload = await uploadPhotos(api.getToken(), album._id, [await pngBuffer()]);
  assert.equal(upload.status, 201);

  const listed = await admin.get('/admin/albums?search=admin%20visible');
  assert.equal(listed.status, 200, JSON.stringify(listed.body));
  assert.equal(listed.body.data.albums.length, 1);
  assert.equal(listed.body.data.albums[0].photoCount, 1);
  assert.equal(listed.body.data.albums[0].ownerId.email, user.email);
  assert.equal(listed.body.data.albums[0].ownerPlan, 'free');
  assert.equal(listed.body.data.albums[0].photoLimit, 30);

  const deactivated = await admin.patch(`/admin/albums/${album._id}`, { isActive: false });
  assert.equal(deactivated.status, 200);
  assert.equal(deactivated.body.data.album.isActive, false);

  const deleted = await admin.delete(`/admin/albums/${album._id}`);
  assert.equal(deleted.status, 200);
  const gone = await api.get(`/albums/${album._id}`);
  assert.equal(gone.status, 404);
});
