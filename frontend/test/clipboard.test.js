import test from 'node:test';
import assert from 'node:assert/strict';

import { copyText } from '../src/lib/clipboard.js';

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

function mockDocument({ execCommandResult = true, execCommandThrows = false } = {}) {
  const events = [];
  const textarea = {
    style: {},
    setAttribute: (key, value) => events.push(['setAttribute', key, value]),
    focus: () => events.push(['focus']),
    select: () => events.push(['select']),
    setSelectionRange: (start, end) => events.push(['setSelectionRange', start, end]),
  };
  const document = {
    createElement: (tag) => {
      events.push(['createElement', tag]);
      return textarea;
    },
    body: {
      appendChild: (node) => events.push(['appendChild', node === textarea]),
      removeChild: (node) => events.push(['removeChild', node === textarea]),
    },
    execCommand: (command) => {
      events.push(['execCommand', command]);
      if (execCommandThrows) throw new Error('execCommand indisponible');
      return execCommandResult;
    },
  };
  return { document, events, textarea };
}

test('copyText : utilise navigator.clipboard quand disponible', async () => {
  let written = '';
  setGlobal('navigator', {
    clipboard: {
      writeText: async (value) => {
        written = value;
      },
    },
  });
  setGlobal('document', mockDocument().document);

  assert.equal(await copyText('https://mon-celebra.vercel.app/e/mariage'), true);
  assert.equal(written, 'https://mon-celebra.vercel.app/e/mariage');
});

test('copyText : bascule sur textarea + execCommand si l API echoue', async () => {
  setGlobal('navigator', {
    clipboard: {
      writeText: async () => {
        throw new Error('permission refusee');
      },
    },
  });
  const { document, events } = mockDocument({ execCommandResult: true });
  setGlobal('document', document);

  assert.equal(await copyText('lien public'), true);
  assert.ok(events.some((e) => e[0] === 'execCommand' && e[1] === 'copy'));
  assert.ok(events.some((e) => e[0] === 'appendChild' && e[1] === true));
  assert.ok(events.some((e) => e[0] === 'removeChild' && e[1] === true));
});

test('copyText : retourne false si la copie echoue', async () => {
  setGlobal('navigator', {});
  setGlobal('document', mockDocument({ execCommandThrows: true }).document);

  assert.equal(await copyText('lien public'), false);
});

test('copyText : retourne false pour un texte vide', async () => {
  let called = false;
  setGlobal('navigator', {
    clipboard: {
      writeText: async () => {
        called = true;
      },
    },
  });

  assert.equal(await copyText(''), false);
  assert.equal(await copyText(null), false);
  assert.equal(called, false);
});
