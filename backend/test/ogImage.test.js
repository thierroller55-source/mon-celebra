import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_MAX_BYTES,
  OG_IMAGE_WIDTH,
  composeOgImage,
} from '../src/services/ogImage.service.js';
import {
  buildShareDescription,
  buildShareTitle,
} from '../src/services/shareContent.service.js';

const event = {
  slug: 'mariage-stefane-luxcia',
  title: 'Mariage',
  category: 'mariage',
  language: 'fr',
  date: new Date('2026-12-20T12:00:00.000Z'),
  details: { groomName: 'Stefane', brideName: 'Luxcia' },
};

test('titre OG : un titre generique est enrichi avec les noms', () => {
  assert.equal(buildShareTitle(event), 'Mariage de Stefane & Luxcia');
});

test('titre OG : un titre personnalise est conserve et borne a 70 caracteres', () => {
  const title = 'Un titre personnalise tres long qui doit rester lisible malgre sa longueur';
  const result = buildShareTitle({ ...event, title });
  assert.ok(result.length <= 70);
  assert.ok(result.startsWith('Un titre personnalise'));
});

test('description OG : tagline prioritaire puis date et lieu', () => {
  assert.equal(
    buildShareDescription({ ...event, tagline: 'Venez celebrer avec nous' }),
    'Venez celebrer avec nous',
  );
  assert.match(
    buildShareDescription({
      ...event,
      location: { name: 'Dakar' },
    }),
    /20 décembre 2026 · Dakar/,
  );
});

test('image OG : JPEG 1200x630 sous 300 Ko', async () => {
  const image = await composeOgImage(event);
  const metadata = await sharp(image.buffer).metadata();

  assert.equal(image.format, 'jpeg');
  assert.equal(image.width, OG_IMAGE_WIDTH);
  assert.equal(image.height, OG_IMAGE_HEIGHT);
  assert.equal(metadata.format, 'jpeg');
  assert.equal(metadata.width, OG_IMAGE_WIDTH);
  assert.equal(metadata.height, OG_IMAGE_HEIGHT);
  assert.ok(image.bytes <= OG_IMAGE_MAX_BYTES, `${image.bytes} octets`);
});
