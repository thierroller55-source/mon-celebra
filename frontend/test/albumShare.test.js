import test from 'node:test';
import assert from 'node:assert/strict';

import {
  albumDownloadUrl,
  albumPhotoDownloadUrl,
  publicAlbumUrl,
} from '../src/services/album.service.js';
import { buildAlbumWhatsAppUrl } from '../src/lib/albumShare.js';

test('URL publique album : domaine officiel et slug encode', () => {
  assert.equal(
    publicAlbumUrl('mariage-de-awa-1234'),
    'https://mon-celebra.vercel.app/album/mariage-de-awa-1234',
  );
  assert.equal(
    publicAlbumUrl('mariage-de-awa-1234', '2468'),
    'https://mon-celebra.vercel.app/album/mariage-de-awa-1234?code=2468',
  );
});

test('URLs de telechargement : photo et archive ZIP en same-origin', () => {
  assert.equal(
    albumDownloadUrl('mon-album-abcd', '2468'),
    '/api/public/albums/mon-album-abcd/download?code=2468',
  );
  assert.equal(
    albumPhotoDownloadUrl('mon-album-abcd', 'photo1'),
    '/api/public/albums/mon-album-abcd/photos/photo1/download',
  );
});

test('lien WhatsApp : contient la description et le lien public', () => {
  const url = buildAlbumWhatsAppUrl(publicAlbumUrl('album-1'));
  assert.ok(url.startsWith('https://wa.me/'));
  assert.match(decodeURIComponent(url), /album-1/);
});
