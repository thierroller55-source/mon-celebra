import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { User } from '../src/models/User.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { seedCatalog } from './helpers/seed.js';
import { createUserClient } from './helpers/accounts.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { purgeExpiredTrashedEvents } from '../src/services/event.service.js';

let server;
let baseUrl;

async function api(path, options = {}, token) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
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

test('corbeille : suppression temporaire, restauration et suppression definitive', async () => {
  const { api: client, user } = await createUserClient(baseUrl);
  const token = client.getToken();

  // 1. Creer un evenement
  const created = await api('/events', {
    method: 'POST',
    body: JSON.stringify({
      category: 'mariage',
      title: 'Evenement corbeille',
      date: '2026-08-01',
      details: {},
    }),
  }, token);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const event = created.body.data.event;

  // Publier pour verifier que la page publique devient inaccessible
  await api(`/events/${event._id}/publish`, { method: 'POST' }, token);
  const publicBefore = await api(`/public/events/${event.slug}`);
  assert.equal(publicBefore.status, 200);

  // 2. Suppression temporaire
  const deleted = await api(`/events/${event._id}`, { method: 'DELETE' }, token);
  assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
  assert.equal(deleted.body.data.event.isDeleted, true);
  assert.ok(deleted.body.data.event.deletedAt);

  // 3. Disparu de la liste active
  const list = await api('/events', {}, token);
  assert.equal(list.status, 200);
  assert.ok(!list.body.data.events.find((e) => e._id === event._id));

  // 4. Present dans la corbeille
  const trash = await api('/events/trash', {}, token);
  assert.equal(trash.status, 200);
  const trashed = trash.body.data.events.find((e) => e._id === event._id);
  assert.ok(trashed, 'evenement absent de la corbeille');
  assert.equal(trashed.title, 'Evenement corbeille');
  assert.equal(trashed.category, 'mariage');

  // 5. Page publique et routes protegees inaccessible
  const publicAfter = await api(`/public/events/${event.slug}`);
  assert.equal(publicAfter.status, 404);
  const getDeleted = await api(`/events/${event._id}`, {}, token);
  assert.equal(getDeleted.status, 404);

  // 6. Un autre utilisateur ne peut pas restaurer
  const { api: otherClient } = await createUserClient(baseUrl);
  const otherToken = otherClient.getToken();
  const forbiddenRestore = await api(`/events/${event._id}/restore`, { method: 'POST' }, otherToken);
  assert.ok([403, 404].includes(forbiddenRestore.status));

  // 7. Restaurer
  const restored = await api(`/events/${event._id}/restore`, { method: 'POST' }, token);
  assert.equal(restored.status, 200, JSON.stringify(restored.body));
  assert.equal(restored.body.data.event.isDeleted, false);
  assert.equal(restored.body.data.event.deletedAt, null);

  const listAfter = await api('/events', {}, token);
  assert.ok(listAfter.body.data.events.find((e) => e._id === event._id));

  const publicRestored = await api(`/public/events/${event.slug}`);
  assert.equal(publicRestored.status, 200);

  // 8. Supprimer a nouveau puis suppression definitive
  await api(`/events/${event._id}`, { method: 'DELETE' }, token);
  const permanent = await api(`/events/trash/${event._id}`, { method: 'DELETE' }, token);
  assert.equal(permanent.status, 200, JSON.stringify(permanent.body));

  const trashAfter = await api('/events/trash', {}, token);
  assert.ok(!trashAfter.body.data.events.find((e) => e._id === event._id));

  const gone = await Event.findById(event._id);
  assert.equal(gone, null);

  assert.ok(user._id);
});

test('corbeille : purge automatique apres 30 jours', async () => {
  const { api: client } = await createUserClient(baseUrl);
  const token = client.getToken();

  const created = await api('/events', {
    method: 'POST',
    body: JSON.stringify({ category: 'anniversaire', title: 'Evenement expire', details: {} }),
  }, token);
  const event = created.body.data.event;

  await api(`/events/${event._id}`, { method: 'DELETE' }, token);

  // Simuler une suppression il y a 31 jours
  await Event.updateOne(
    { _id: event._id },
    { $set: { deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) } },
  );

  const purged = await purgeExpiredTrashedEvents();
  assert.ok(purged >= 1);

  const gone = await Event.findById(event._id);
  assert.equal(gone, null);
});

test('admin : suppression logique puis definitive', async () => {
  const { api: client } = await createUserClient(baseUrl);
  const token = client.getToken();

  const created = await api('/events', {
    method: 'POST',
    body: JSON.stringify({ category: 'soiree', title: 'Evenement admin', details: {} }),
  }, token);
  const event = created.body.data.event;

  const adminUser = await User.create({
    firstName: 'Admin',
    lastName: 'Test',
    email: `admin-trash-${Date.now()}@test.local`,
    passwordHash: await User.hashPassword('Str0ng!Pass'),
    role: 'admin',
    emailVerified: true,
  });
  const adminToken = signAccessToken(adminUser);

  // Suppression logique par defaut
  const soft = await api(`/admin/events/${event._id}`, { method: 'DELETE' }, adminToken);
  assert.equal(soft.status, 200, JSON.stringify(soft.body));
  const trashedEvent = await Event.findById(event._id);
  assert.equal(trashedEvent.isDeleted, true);

  // Visible dans la corbeille admin
  const trashList = await api('/admin/events?trashed=true', {}, adminToken);
  assert.ok(trashList.body.data.events.find((e) => e._id === event._id));

  // Masque de la liste admin par defaut
  const normalList = await api('/admin/events', {}, adminToken);
  assert.ok(!normalList.body.data.events.find((e) => e._id === event._id));

  // Suppression definitive
  const permanent = await api(
    `/admin/events/${event._id}?permanent=true`,
    { method: 'DELETE' },
    adminToken,
  );
  assert.equal(permanent.status, 200, JSON.stringify(permanent.body));
  assert.equal(await Event.findById(event._id), null);
});
