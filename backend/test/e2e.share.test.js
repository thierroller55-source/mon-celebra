import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { seedCatalog } from './helpers/seed.js';
import { createUserClient } from './helpers/accounts.js';

const BOT_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const HUMAN_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

let server;
let baseUrl;

async function makePublishedEvent(api, overrides = {}) {
  const res = await api.post('/events', {
    category: 'graduation',
    title: overrides.title || 'Evenement partage',
    details: { graduateName: 'Awa Diop' },
    ...overrides,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const event = res.body.data.event;
  const pub = await api.post(`/events/${event._id}/publish`);
  assert.equal(pub.status, 200, JSON.stringify(pub.body));
  return pub.body.data.event;
}

function fetchShare(slug, userAgent) {
  return fetch(`${baseUrl}/share/e/${slug}`, {
    headers: { 'user-agent': userAgent },
    redirect: 'manual',
  });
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

test('robot social : Open Graph complet pour un evenement public', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makePublishedEvent(api, {
    title: 'Mariage de Fatou',
    tagline: 'Venez celebrer avec nous',
    language: 'en',
  });
  const pageUrl = `${env.clientUrl}/en/e/${event.slug}`;

  const res = await fetchShare(event.slug, BOT_UA);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);

  const html = await res.text();
  assert.ok(html.includes('<meta property="og:title" content="Mariage de Fatou">'));
  assert.ok(html.includes('<meta property="og:description" content="Venez celebrer avec nous">'));
  assert.ok(html.includes(`<meta property="og:url" content="${pageUrl}">`));
  assert.ok(html.includes('<meta property="og:locale" content="en_US">'));
  assert.ok(html.includes(`<link rel="canonical" href="${pageUrl}">`));
  assert.ok(html.includes('<meta name="robots" content="index, follow">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  // Aucune affiche : une image OG JPEG est generee et versionnee.
  const image = /<meta property="og:image" content="([^"]+)">/.exec(html)?.[1];
  assert.ok(image, 'og:image manquante');
  assert.match(image, /\.jpg(?:\?v=\d+)?$/);
  assert.ok(html.includes('<meta property="og:image:type" content="image/jpeg">'));
  assert.ok(html.includes('<meta property="og:image:width" content="1200">'));
  assert.ok(html.includes('<meta property="og:image:height" content="630">'));
  assert.match(res.headers.get('cache-control') || '', /s-maxage=\d+/);
  assert.match(res.headers.get('vary') || '', /User-Agent/i);
});

test('robot social : le titre est echappe (pas d injection HTML)', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makePublishedEvent(api, {
    title: 'Fete <script>alert("x")</script> & Cie',
  });

  const res = await fetchShare(event.slug, 'WhatsApp/2.23');
  assert.equal(res.status, 200);

  const html = await res.text();
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&amp; Cie'));
});

test('robot social : meme titre generique enrichi avec les noms', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makePublishedEvent(api, {
    category: 'mariage',
    title: 'Mariage',
    details: { groomName: 'Stefane', brideName: 'Luxcia' },
  });

  const res = await fetchShare(event.slug, BOT_UA);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('<meta property="og:title" content="Mariage de Stefane &amp; Luxcia">'));
});

test('robot social : evenement prive ou protege -> apercu neutre sans fuite', async () => {
  const cases = [
    { title: 'Anniversaire prive', visibility: 'private' },
    { title: 'Mariage secret', visibility: 'password', accessCode: '1234' },
  ];

  for (const overrides of cases) {
    const { api } = await createUserClient(baseUrl);
    const event = await makePublishedEvent(api, overrides);
    const res = await fetchShare(event.slug, BOT_UA);
    assert.equal(res.status, 200);

    const html = await res.text();
    assert.ok(!html.includes(overrides.title), `titre fuite : ${overrides.title}`);
    assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
    assert.match(html, /property="og:image" content="[^"]+og-default\.jpg"/);
    assert.ok(html.includes('<meta property="og:image:type" content="image/jpeg">'));
  }
});

test('robot social : brouillon -> 200 neutre, inconnu -> 404 neutre', async () => {
  const { api } = await createUserClient(baseUrl);
  const created = await api.post('/events', {
    category: 'graduation',
    title: 'Brouillon pas publie',
    details: { graduateName: 'Awa Diop' },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const draft = await fetchShare(created.body.data.event.slug, BOT_UA);
  assert.equal(draft.status, 200);
  const draftHtml = await draft.text();
  assert.ok(draftHtml.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(!draftHtml.includes('Brouillon pas publie'));
  assert.match(draftHtml, /og-default\.jpg/);

  const unknown = await fetchShare('slug-inexistant-xyz', BOT_UA);
  assert.equal(unknown.status, 404);
  const unknownHtml = await unknown.text();
  assert.ok(unknownHtml.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.match(unknownHtml, /og-default\.jpg/);
});

test('apercu : le bouton actualiser incremente la version sans polluer le canonical', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makePublishedEvent(api, { title: 'Version OG' });
  assert.ok(event.share?.version >= 1);

  const refreshed = await api.post(`/events/${event._id}/share/refresh`);
  assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
  const updated = refreshed.body.data.event;
  assert.equal(updated.share.version, event.share.version + 1);
  assert.match(updated.share.imageUrl, new RegExp(`\\?v=${updated.share.version}$`));

  const res = await fetchShare(event.slug, BOT_UA);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes(`content="${updated.share.imageUrl}"`));
  assert.ok(!html.includes('?v=') || html.includes(`<link rel="canonical" href="${env.clientUrl}/fr/e/${event.slug}">`));
});

test('navigateur : redirection vers la page publique de la SPA', async () => {
  const { api } = await createUserClient(baseUrl);
  const event = await makePublishedEvent(api, { title: 'Redirection', language: 'wo' });
  const pageUrl = `${env.clientUrl}/wo/e/${event.slug}`;

  const res = await fetchShare(event.slug, HUMAN_UA);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), pageUrl);
});
