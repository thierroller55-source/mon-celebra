import './helpers/mongo.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectTestDB, disconnectTestDB, stopMongo } from './helpers/mongo.js';
import { seedCatalog } from './helpers/seed.js';
import { createUserClient } from './helpers/accounts.js';

const WHATSAPP_UA = 'WhatsApp/2.23.20.0 A (Android 13)';
const HUMAN_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

let server;
let baseUrl;

function photoForm(buffers) {
  const form = new FormData();
  buffers.forEach((buffer, index) => {
    form.append('photos', new Blob([buffer], { type: 'image/png' }), `photo-${index + 1}.png`);
  });
  return form;
}

async function png(color) {
  return sharp({ create: { width: 600, height: 400, channels: 3, background: color } })
    .png()
    .toBuffer();
}

function fetchShare(slug, userAgent = WHATSAPP_UA) {
  return fetch(`${baseUrl}/share/album/${slug}`, {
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

test('WhatsApp : apercu Open Graph genere cote serveur avec couverture, titre et description', async () => {
  const { api } = await createUserClient(baseUrl);
  const created = await api.post('/albums', {
    name: 'Mariage de Awa & Ibrahima',
    description: 'Nos plus beaux souvenirs',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const album = created.body.data.album;

  const upload = await fetch(`${baseUrl}/albums/${album._id}/photos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.getToken()}` },
    body: photoForm([await png({ r: 190, g: 150, b: 90 })]),
  });
  assert.equal(upload.status, 201, await upload.text().catch(() => ''));

  // Navigateur humain : redirection vers la SPA, jamais de HTML OG.
  const human = await fetchShare(album.slug, HUMAN_UA);
  assert.equal(human.status, 302);
  assert.equal(human.headers.get('location'), `${env.clientUrl}/album/${album.slug}`);

  const res = await fetchShare(album.slug);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  const html = await res.text();

  assert.ok(html.includes('<meta property="og:title" content="Mariage de Awa &amp; Ibrahima">'));
  assert.ok(html.includes('<meta property="og:description" content="Nos plus beaux souvenirs">'));
  assert.ok(html.includes(`<meta property="og:url" content="${env.clientUrl}/album/${album.slug}">`));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.ok(html.includes('<meta name="twitter:title" content="Mariage de Awa &amp; Ibrahima">'));
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(html.includes('<meta property="og:image:type" content="image/jpeg">'));
  assert.ok(html.includes('<meta property="og:image:width" content="1200">'));
  assert.ok(html.includes('<meta property="og:image:height" content="630">'));

  const imageUrl = /<meta property="og:image" content="([^"]+)">/.exec(html)?.[1];
  assert.ok(imageUrl, 'og:image absente');
  assert.match(imageUrl, /^https?:\/\/.+\.jpg\?v=\d+$/);
  assert.ok(html.includes(`<meta name="twitter:image" content="${imageUrl}">`));

  // En test, PUBLIC_BASE_URL pointe vers le port 5000 par defaut : on cible
  // le serveur de test ephemeral qui sert le meme dossier /uploads.
  const imageFetchUrl = imageUrl.replace(env.PUBLIC_BASE_URL, new URL(baseUrl).origin);
  const image = await fetch(imageFetchUrl);
  assert.equal(image.status, 200);
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length < 300 * 1024, `image trop lourde : ${bytes.length} octets`);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.width, 1200);
  assert.equal(meta.height, 630);
  assert.equal(meta.format, 'jpeg');
  assert.ok(!meta.exif, 'l image OG ne doit pas contenir EXIF/GPS');
  assert.ok(!meta.xmp, 'l image OG ne doit pas contenir XMP');
  assert.ok(!meta.icc, 'l image OG ne doit pas contenir ICC');
});

test('WhatsApp : album vide ou protege affiche une image par defaut sans fuite', async () => {
  const { api } = await createUserClient(baseUrl);
  const empty = await api.post('/albums', { name: 'Album vide confidentiel' });
  assert.equal(empty.status, 201);
  const emptyHtml = await (await fetchShare(empty.body.data.album.slug)).text();
  assert.ok(!emptyHtml.includes('Album vide confidentiel'));
  assert.match(emptyHtml, /og-default\.jpg/);
  assert.ok(emptyHtml.includes('<meta name="robots" content="noindex, nofollow">'));

  const hidden = await api.post('/albums', {
    name: 'Album secret',
    isProtected: true,
    accessCode: '2468',
  });
  assert.equal(hidden.status, 201, JSON.stringify(hidden.body));
  const hiddenHtml = await (await fetchShare(hidden.body.data.album.slug)).text();
  assert.ok(!hiddenHtml.includes('Album secret'));
  assert.match(hiddenHtml, /og-default\.jpg/);

  const unknown = await fetchShare('album-inexistant-xyz');
  assert.equal(unknown.status, 404);
  assert.match(await unknown.text(), /og-default\.jpg/);
});

test('WhatsApp : la couverture choisie par le proprietaire remplace la premiere photo et invalide le cache', async () => {
  const { api } = await createUserClient(baseUrl);
  const created = await api.post('/albums', { name: 'Album couverture' });
  assert.equal(created.status, 201);
  const album = created.body.data.album;

  const upload = await fetch(`${baseUrl}/albums/${album._id}/photos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.getToken()}` },
    body: photoForm([
      await png({ r: 225, g: 180, b: 70 }), // premiere photo : or
      await png({ r: 40, g: 90, b: 220 }), // deuxieme photo : bleu
    ]),
  });
  assert.equal(upload.status, 201);
  const photos = (await upload.json()).data.album.photos;

  const firstHtml = await (await fetchShare(album.slug)).text();
  const firstImageUrl = /<meta property="og:image" content="([^"]+)">/.exec(firstHtml)?.[1];
  assert.match(firstImageUrl, /\?v=1$/);
  const firstBytes = Buffer.from(
    await (await fetch(firstImageUrl.replace(env.PUBLIC_BASE_URL, new URL(baseUrl).origin))).arrayBuffer(),
  );
  const gold = await sharp(firstBytes)
    .extract({ left: 80, top: 300, width: 120, height: 120 })
    .stats();
  assert.ok(gold.channels[0].mean > gold.channels[2].mean, 'la premiere photo (or) doit etre utilisee');

  const cover = await api.patch(`/albums/${album._id}`, { coverPhotoId: photos[1]._id });
  assert.equal(cover.status, 200, JSON.stringify(cover.body));

  const secondHtml = await (await fetchShare(album.slug)).text();
  const secondImageUrl = /<meta property="og:image" content="([^"]+)">/.exec(secondHtml)?.[1];
  assert.match(secondImageUrl, /\?v=2$/);
  assert.notEqual(secondImageUrl, firstImageUrl);
  const secondBytes = Buffer.from(
    await (await fetch(secondImageUrl.replace(env.PUBLIC_BASE_URL, new URL(baseUrl).origin))).arrayBuffer(),
  );
  const blue = await sharp(secondBytes)
    .extract({ left: 80, top: 300, width: 120, height: 120 })
    .stats();
  assert.ok(blue.channels[2].mean > blue.channels[0].mean, 'la couverture choisie (bleu) doit etre utilisee');
});
