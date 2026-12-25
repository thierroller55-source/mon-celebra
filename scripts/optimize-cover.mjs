#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceArg = process.argv[2];
const sourcePath = sourceArg
  ? path.resolve(root, sourceArg)
  : path.join(root, 'couverure-arrier-plan.jpeg');
if (!sourceArg) {
  console.warn('Usage: node scripts/optimize-cover.mjs <source-image> (defaulting to legacy local filename)');
}
const outputDir = path.join(root, 'frontend/public/images');
const tokenPath = path.join(root, 'frontend/src/styles/tokens.css');
const WIDTHS = [640, 1024, 1600, 2400];

function formatSize(bytes) {
  return `${Math.round(bytes / 1024)} Ko`;
}

function toDataUrl(buffer) {
  return `data:image/webp;base64,${buffer.toString('base64')}`;
}

function injectToken(file, name, value) {
  const pattern = new RegExp(`(  ${name}: )[^;]+;`);
  if (!pattern.test(file)) throw new Error(`Jeton introuvable: ${name}`);
  return file.replace(pattern, `$1${value};`);
}

async function generateVariant(width, format) {
  const ext = format;
  const name = `cover-bg-${width}.${ext}`;
  const outputPath = path.join(outputDir, name);
  const pipeline = sharp(sourcePath)
    .resize({ width, withoutEnlargement: true })
    .modulate({ saturation: 0.9, brightness: 0.94 });

  if (format === 'webp') {
    await pipeline.webp({ quality: 75, effort: 6 }).toFile(outputPath);
  } else {
    await pipeline.jpeg({ quality: 75, mozjpeg: true, progressive: true }).toFile(outputPath);
  }

  const stat = await fs.stat(outputPath);
  return { name, width, format, bytes: stat.size, label: formatSize(stat.size) };
}

async function main() {
  await fs.mkdir(outputDir, { recursive: true });

  const meta = await sharp(sourcePath).metadata();
  const dominant = await sharp(sourcePath).stats();
  const { r, g, b } = dominant.dominant;
  const dominantHex = `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  const dominantRgb = `${r} ${g} ${b}`;

  const tiny = await sharp(sourcePath)
    .resize({ width: 24 })
    .blur(1)
    .webp({ quality: 40 })
    .toBuffer();

  const variants = [];
  for (const width of WIDTHS) {
    if (meta.width && width > meta.width) continue;
    variants.push(await generateVariant(width, 'webp'));
    variants.push(await generateVariant(width, 'jpeg'));
  }

  let tokenFile = await fs.readFile(tokenPath, 'utf8');
  tokenFile = injectToken(tokenFile, '--bg-dominant', `rgb(${dominantRgb})`);
  tokenFile = injectToken(tokenFile, '--bg-fallback-rgb', dominantRgb);
  tokenFile = injectToken(tokenFile, '--bg-tiny', `url("${toDataUrl(tiny)}")`);
  await fs.writeFile(tokenPath, tokenFile);

  const report = {
    source: {
      path: path.relative(root, sourcePath),
      width: meta.width,
      height: meta.height,
      bytes: (await fs.stat(sourcePath)).size,
      label: formatSize((await fs.stat(sourcePath)).size),
    },
    dominant: { hex: dominantHex, rgb: dominantRgb },
    tiny: { bytes: tiny.length, label: formatSize(tiny.length) },
    variants,
    notes: [
      `largest generated width is ${meta.width}px source-limited (requested up to 2400px)`,
      'AVIF not generated because local sharp reports no AVIF output support',
    ],
  };

  await fs.writeFile(path.join(outputDir, 'cover-bg-meta.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
