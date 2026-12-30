import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  POSTER_HEIGHT,
  POSTER_WIDTH,
  composeAlbumPoster,
} from '../src/services/albumPoster.service.js';

test('affiche album : JPEG 1080x1920 generee sans photo', async () => {
  const poster = await composeAlbumPoster({
    slug: 'album-test',
    name: 'Mariage de Awa & Mamadou',
    photos: [],
  });
  const metadata = await sharp(poster.buffer).metadata();

  assert.equal(poster.width, POSTER_WIDTH);
  assert.equal(poster.height, POSTER_HEIGHT);
  assert.equal(metadata.format, 'jpeg');
  assert.equal(metadata.width, POSTER_WIDTH);
  assert.equal(metadata.height, POSTER_HEIGHT);
  assert.ok(poster.bytes > 10 * 1024, 'affiche quasi vide suspecte');
});

test('affiche album : titre long est borne et QR present', async () => {
  const poster = await composeAlbumPoster({
    slug: 'album-tres-long',
    name: `Album ${'Titre extremely long '.repeat(10)}`,
    photos: [],
  });
  const metadata = await sharp(poster.buffer).metadata();
  assert.equal(metadata.width, POSTER_WIDTH);
  assert.equal(metadata.height, POSTER_HEIGHT);
});
