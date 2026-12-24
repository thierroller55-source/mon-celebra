import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SITE_URL,
  canNativeShare,
  getInviteText,
  getShareData,
  getShareLinks,
  nativeShareSite,
} from '../src/lib/shareSite.js';

function setNavigator(value) {
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
}

test('lien officiel : domine par defaut sans inventer de domaine', () => {
  assert.equal(SITE_URL, 'https://mon-celebra.vercel.app');
});

test('message d invitation : contient le texte convenu et le lien officiel', () => {
  const text = getInviteText();
  assert.ok(text.startsWith('🎉 Découvrez Mon Celebra !'));
  assert.ok(text.includes('mariages, anniversaires, baptêmes'));
  assert.ok(text.endsWith(SITE_URL));
});

test('donnees de partage natif : titre, message et lien officiel', () => {
  const data = getShareData();
  assert.equal(data.title, 'Mon Celebra');
  assert.equal(data.url, SITE_URL);
  assert.equal(data.text, getInviteText());
});

test('partage natif : retourne unsupported sans navigator.share', async () => {
  setNavigator({});
  assert.equal(canNativeShare(), false);
  assert.equal((await nativeShareSite()).status, 'unsupported');
});

test('partage natif : ignore canShare quand absent et transmet les donnees', async () => {
  let received = null;
  setNavigator({
    share: async (data) => {
      received = data;
    },
  });
  assert.equal(canNativeShare(), true);
  assert.equal((await nativeShareSite()).status, 'shared');
  assert.equal(received.url, SITE_URL);
});

test('partage natif : annulation utilisateur sans erreur', async () => {
  setNavigator({
    share: async () => {
      const err = new Error('annule');
      err.name = 'AbortError';
      throw err;
    },
  });
  assert.equal((await nativeShareSite()).status, 'cancelled');
});

test('partage natif : signale les autres erreurs', async () => {
  setNavigator({
    share: async () => {
      throw new Error('non autorise');
    },
  });
  assert.equal((await nativeShareSite()).status, 'error');
});

test('liens sociaux : encodent le lien officiel et le message pour chaque canal', () => {
  const links = getShareLinks();
  const text = encodeURIComponent(getInviteText());
  const url = encodeURIComponent(SITE_URL);

  assert.equal(links.whatsapp, `https://wa.me/?text=${text}`);
  assert.equal(links.facebook, `https://www.facebook.com/sharer/sharer.php?u=${url}`);
  assert.equal(links.messenger, `https://www.facebook.com/sharer/sharer.php?u=${url}`);
  assert.equal(links.telegram, `https://t.me/share/url?url=${url}&text=${text}`);
  assert.equal(links.sms, `sms:?&body=${text}`);
  assert.ok(links.email.startsWith('mailto:?subject='));
  assert.ok(links.email.includes(text));
});
