#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'frontend', 'public');
const sourcePath = path.join(publicDir, 'favicon.svg');

const sourceSvg = await fs.readFile(sourcePath, 'utf8');
const markPath = sourceSvg.match(/<path d="([^"]+)"/)?.[1];
const sourceGold = sourceSvg.match(/<rect[^>]*fill="([^"]+)"/)?.[1] || '#B08D57';
const sourceMark = sourceSvg.match(/<path[^>]*fill="([^"]+)"/)?.[1] || '#FFFFFF';

if (!markPath) {
  throw new Error('Logo source introuvable dans frontend/public/favicon.svg');
}

function iconSvg({ size, background, mark, scale, radius = 0 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><rect width="64" height="64" rx="${radius}" fill="${background}"/><path d="${markPath}" fill="${mark}" transform="translate(32 32) scale(${scale}) translate(-32 -32)"/></svg>`;
}

function renderPng(size, background, mark, scale, radius = 0) {
  return sharp(Buffer.from(iconSvg({ size, background, mark, scale, radius })))
    .flatten({ background })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function makeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const directory = [];
  const images = [];
  let offset = 6 + entries.length * 16;

  for (const { size, data } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    directory.push(entry);
    images.push(data);
    offset += data.length;
  }

  return Buffer.concat([header, ...directory, ...images]);
}

await fs.mkdir(publicDir, { recursive: true });

await fs.writeFile(path.join(publicDir, 'icon-192.png'), await renderPng(192, sourceGold, sourceMark, 1.55));
await fs.writeFile(path.join(publicDir, 'icon-512.png'), await renderPng(512, sourceGold, sourceMark, 1.55));
await fs.writeFile(path.join(publicDir, 'icon-maskable-512.png'), await renderPng(512, '#15120b', '#ead39b', 1.22));
await fs.writeFile(path.join(publicDir, 'apple-touch-icon.png'), await renderPng(180, sourceGold, sourceMark, 1.45));

const ico32 = await renderPng(32, sourceGold, sourceMark, 1.55);
const ico48 = await renderPng(48, sourceGold, sourceMark, 1.55);
await fs.writeFile(path.join(publicDir, 'favicon.ico'), makeIco([
  { size: 32, data: ico32 },
  { size: 48, data: ico48 },
]));

console.log('PWA icons generated in frontend/public');
