import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import sharp from 'sharp';

import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { albumShareSource } from './ogImage.service.js';
import { fetchImageBytes } from './storage.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Copie du logo officiel frontend (public/images/brand/logo-full.webp).
const LOGO_PATH = path.resolve(__dirname, '../../assets/brand/logo.webp');

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1920;

const FONT = 'DejaVu Sans, Arial, Helvetica, "Segoe UI", Roboto, sans-serif';
const QR_CAPTION = 'Scannez pour voir les photos';

// Mise en page (canvas 1080x1920).
const PHOTO = { x: 80, y: 70, w: 920, h: 780 };
const CARD = { x: 220, y: 1090, w: 640, h: 650 };
const QR = { x: 280, y: 1130, size: 520 };
const LOGO = { w: 210, top: 1765 };

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildBackground() {
  return Buffer.from(
    `<svg width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0F17"/>
          <stop offset="55%" stop-color="#2a2232"/>
          <stop offset="100%" stop-color="#7b5f39"/>
        </linearGradient>
      </defs>
      <rect width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" fill="url(#bg)"/>
      <circle cx="980" cy="160" r="230" fill="#B08D57" opacity="0.14"/>
      <circle cx="110" cy="880" r="260" fill="#FFFFFF" opacity="0.05"/>
      <circle cx="960" cy="1560" r="250" fill="#B08D57" opacity="0.10"/>
      <rect x="36" y="36" width="${POSTER_WIDTH - 72}" height="${POSTER_HEIGHT - 72}" fill="none" stroke="#B08D57" stroke-opacity="0.35" stroke-width="3" rx="24"/>
    </svg>`,
  );
}

function buildRoundedRect(width, height, radius, fill) {
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>
    </svg>`,
  );
}

/** Decoupe une image en rectangle a coins arrondis (masque dest-in). */
async function roundedImage(buffer, width, height, radius) {
  const resized = await sharp(buffer)
    .rotate()
    .resize(width, height, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  return sharp(resized)
    .composite([{ input: buildRoundedRect(width, height, radius, '#FFFFFF'), blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/** Decoupe le titre en lignes courtes, puis tronque avec "…" si besoin. */
function wrapTitle(text, maxChars = 26, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    while (current.length > maxChars) {
      lines.push(current.slice(0, maxChars));
      current = current.slice(maxChars);
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${last.slice(0, Math.max(1, maxChars - 1))}…`;
  return kept;
}

function buildTextOverlay(title) {
  const lines = wrapTitle(title);
  const lineHeight = 74;
  const firstBaseline = 965;
  const texts = [
    `<text x="540" y="918" text-anchor="middle" font-family='${FONT}' font-size="30" font-weight="600" letter-spacing="8" fill="#E7C980">ALBUM PHOTO</text>`,
    ...lines.map(
      (line, index) =>
        `<text x="540" y="${firstBaseline + index * lineHeight}" text-anchor="middle" font-family='${FONT}' font-size="56" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`,
    ),
    `<text x="540" y="1700" text-anchor="middle" font-family='${FONT}' font-size="36" font-weight="500" fill="#4B5563">${escapeXml(QR_CAPTION)}</text>`,
  ];
  return Buffer.from(
    `<svg width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" xmlns="http://www.w3.org/2000/svg">${texts.join('')}</svg>`,
  );
}

let logoPromise = null;
function loadLogo() {
  logoPromise ??= fs.readFile(LOGO_PATH).catch((error) => {
    logger.warn(`Logo Mon Celebra introuvable pour l'affiche album : ${error.message}`);
    return null;
  });
  return logoPromise;
}

/**
 * Genere l'affiche verticale 1080x1920 de l'album : photo de couverture,
 * titre, QR code (noir sur blanc, marge genereuse) pointant vers la page
 * publique de l'album, mention « Scannez pour voir les photos » et logo
 * Mon Celebra. Generee a la demande : toujours a jour (couverture/titre).
 */
export async function composeAlbumPoster(album, targetUrl = null) {
  const source = albumShareSource(album);
  const composites = [];

  if (source) {
    try {
      const bytes = await fetchImageBytes(source);
      composites.push({
        input: await roundedImage(bytes, PHOTO.w, PHOTO.h, 28),
        top: PHOTO.y,
        left: PHOTO.x,
      });
    } catch (error) {
      logger.warn(`Couverture album indisponible pour l'affiche ${album?.slug}: ${error.message}`);
    }
  }

  composites.push({
    input: buildRoundedRect(CARD.w, CARD.h, 28, '#FFFFFF'),
    top: CARD.y,
    left: CARD.x,
  });

  const url =
    targetUrl || `${env.clientUrl}/album/${encodeURIComponent(album.slug)}`;
  const qr = await QRCode.toBuffer(url, {
    width: QR.size,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: '#111111', light: '#FFFFFF' },
  });
  composites.push({ input: qr, top: QR.y, left: QR.x });

  const logo = await loadLogo();
  if (logo) {
    const logoHeight = Math.round((LOGO.w * 795) / 1200);
    const logoBuffer = await sharp(logo)
      .resize(LOGO.w, logoHeight)
      .png()
      .toBuffer();
    composites.push({
      input: logoBuffer,
      top: LOGO.top,
      left: Math.round((POSTER_WIDTH - LOGO.w) / 2),
    });
  }

  composites.push({ input: buildTextOverlay(album?.name), top: 0, left: 0 });

  const buffer = await sharp(buildBackground())
    .composite(composites)
    .flatten({ background: '#0B0F17' })
    .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:2:0' })
    .toBuffer();

  return { buffer, width: POSTER_WIDTH, height: POSTER_HEIGHT, bytes: buffer.length };
}
