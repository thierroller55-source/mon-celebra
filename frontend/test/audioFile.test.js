import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAudioExtension,
  isAllowedAudioMimeType,
  normalizeAudioFile,
} from '../src/lib/audioFile.js';
import { MAX_AUDIO_SIZE_MB } from '../src/utils/constants.js';

test('extension audio : extraction et validation', () => {
  assert.equal(getAudioExtension('Mon morceau.M4A'), '.m4a');
  assert.equal(getAudioExtension('archive.zip'), '.zip');
});

test('MIME audio : variantes mobiles acceptees, generiques tolerees', () => {
  assert.equal(isAllowedAudioMimeType('audio/x-m4a'), true);
  assert.equal(isAllowedAudioMimeType('audio/vnd.dlna.adts'), true);
  assert.equal(isAllowedAudioMimeType('application/octet-stream'), true);
  assert.equal(isAllowedAudioMimeType('image/png'), false);
});

test('fichier iOS sans MIME : type canonique restaure depuis .m4a', () => {
  const file = new File(['audio'], 'morceau.m4a', { type: '' });
  const result = normalizeAudioFile(file);

  assert.equal(result.ok, true);
  assert.equal(result.extension, '.m4a');
  assert.equal(result.mimeType, 'audio/mp4');
  assert.equal(result.file.type, 'audio/mp4');
  assert.equal(result.filename, 'morceau.m4a');
});

test('fichier audio generique .mp3 : conserve pour l upload', () => {
  const file = new File(['audio'], 'musique.mp3', { type: 'application/octet-stream' });
  const result = normalizeAudioFile(file);

  assert.equal(result.ok, true);
  assert.equal(result.file.type, 'audio/mpeg');
});

test('fichier partage sans extension : extension deduite du MIME audio', () => {
  const file = new File(['audio'], 'shared-audio', { type: 'audio/x-m4a' });
  const result = normalizeAudioFile(file);

  assert.equal(result.ok, true);
  assert.equal(result.extension, '.m4a');
  assert.equal(result.mimeType, 'audio/mp4');
});

test('extension non audio et fichier trop lourd refuses', () => {
  assert.equal(normalizeAudioFile(new File(['x'], 'note.txt', { type: 'text/plain' })).ok, false);

  const big = new File([new Uint8Array(8)], 'gros.mp3', { type: 'audio/mpeg' });
  Object.defineProperty(big, 'size', { value: MAX_AUDIO_SIZE_MB * 1024 * 1024 + 1 });
  assert.equal(normalizeAudioFile(big).error, 'tooLarge');
});
