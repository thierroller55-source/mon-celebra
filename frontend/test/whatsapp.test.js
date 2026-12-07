import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WHATSAPP_NUMBER,
  buildContactMessage,
  buildPassRequestMessage,
  buildWhatsAppUrl,
  formatPriceFcfa,
} from '../src/lib/whatsapp.js';

test('numero professionnel au format international sans plus ni espace', () => {
  assert.equal(WHATSAPP_NUMBER, '221765711533');
});

test('choix du pass : message construit a partir du nom et du prix donnes', () => {
  const message = buildPassRequestMessage('Pass Événement', 2500);

  assert.ok(message.includes('Pass sélectionné : Pass Événement'));
  assert.ok(message.includes(`Prix : ${formatPriceFcfa(2500)} FCFA.`));
  assert.ok(message.includes('Je souhaite souscrire à votre offre Premium.'));

  const pro = buildPassRequestMessage('Pro', 3000);
  assert.ok(pro.includes('Pass sélectionné : Pro'));
  assert.ok(pro.includes(`Prix : ${formatPriceFcfa(3000)} FCFA.`));
  assert.notEqual(pro, message);
});

test('choix du pass : lien wa.me encode le message pret a envoyer', () => {
  const message = buildPassRequestMessage('Pass Événement', 2500);
  const url = buildWhatsAppUrl(message);

  assert.ok(url.startsWith('https://wa.me/221765711533?text='));
  assert.ok(url.includes('%0A'));
  assert.ok(url.includes('%C3%A9'));

  const encoded = url.slice(url.indexOf('?text=') + 6);
  assert.equal(decodeURIComponent(encoded), message);
});

test('nous contacter : message et lien vers le bon numero', () => {
  const message = buildContactMessage();
  const url = buildWhatsAppUrl(message);

  assert.ok(message.includes('plus d\'informations sur les offres et les tarifs'));
  assert.ok(message.includes('procédure pour activer mon compte'));
  assert.ok(url.startsWith('https://wa.me/221765711533?text='));
  assert.equal(
    decodeURIComponent(url.slice(url.indexOf('?text=') + 6)),
    message,
  );
});

test('formatPriceFcfa n inventaire aucun prix', () => {
  assert.equal(formatPriceFcfa(null), '');
  assert.equal(formatPriceFcfa(undefined), '');
  assert.equal(formatPriceFcfa(0), '0');
});
