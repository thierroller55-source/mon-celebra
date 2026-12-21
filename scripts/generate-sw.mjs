#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'frontend', 'dist');
const swPath = path.join(distDir, 'sw.js');
const excludedPrefixes = ['/screenshots/', '/template-previews/', '/og-default.'];
const entries = [];

async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(absolute);
    } else {
      entries.push(absolute);
    }
  }
}

await walk(distDir);

const files = entries
  .map((file) => ({ file, url: `/${path.relative(distDir, file).split(path.sep).join('/')}` }))
  .filter(({ file, url }) => path.basename(file) !== 'sw.js' && !excludedPrefixes.some((prefix) => url.startsWith(prefix)))
  .sort((a, b) => a.url.localeCompare(b.url));

const digest = crypto.createHash('sha256');
for (const { file, url } of files) {
  digest.update(url);
  digest.update('\0');
  digest.update(await fs.readFile(file));
}

const version = `celebra-shell-${digest.digest('hex').slice(0, 12)}`;
const precache = files.map(({ url }) => url);

const source = `const CACHE = '${version}';
const SHELL = '/index.html';
const PRECACHE = ${JSON.stringify(precache, null, 2)};
const STATIC_DESTINATIONS = new Set(['style', 'script', 'font', 'image', 'manifest']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE);
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('celebra-shell-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(SHELL, { ignoreVary: true })) || Response.error();
      }),
    );
    return;
  }

  if (!STATIC_DESTINATIONS.has(request.destination)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreVary: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const cacheControl = response.headers.get('cache-control') || '';
            if (!cacheControl.includes('no-store') && !cacheControl.includes('private')) {
              return cache.put(request, response.clone()).then(() => response);
            }
          }
          return response;
        })
        .catch(() => cached || Response.error());

      event.waitUntil(network.then(() => undefined, () => undefined));
      return cached || network;
    })(),
  );
});
`;

await fs.writeFile(swPath, source);
console.log(`Service worker generated in frontend/dist/sw.js (${version})`);
