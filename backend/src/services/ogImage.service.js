import sharp from 'sharp';
import { logger } from '../utils/logger.js';
import { deleteImage, fetchImageBytes, uploadImage } from './storage.service.js';
import {
  buildOgImageEyebrow,
  buildOgImageLines,
  buildOgImageSubline,
} from './shareContent.service.js';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_MAX_BYTES = 300 * 1024;

const JPEG_QUALITIES = [86, 80, 74, 68, 62, 56, 50, 44];
const OVERLAY_FONT =
  'DejaVu Sans, Arial, Helvetica, "Segoe UI", Roboto, sans-serif';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function shareSource(event) {
  // Photo de couverture choisie par le proprietaire dans les details
  // de la categorie (coverImage), sinon affiche/galerie.
  if (event?.details?.coverImage?.url) {
    return {
      url: event.details.coverImage.url,
      publicId: event.details.coverImage.publicId,
    };
  }
  if (event?.coverImage?.url) {
    return { url: event.coverImage.url, publicId: event.coverImage.publicId };
  }
  if (event?.poster?.composedUrl) {
    return {
      url: event.poster.composedUrl,
      publicId: event.poster.composedPublicId,
    };
  }
  if (event?.poster?.sourceUrl) {
    return {
      url: event.poster.sourceUrl,
      publicId: event.poster.sourcePublicId,
    };
  }
  if (event?.mainImage?.url) {
    return { url: event.mainImage.url, publicId: event.mainImage.publicId };
  }
  if (event?.design?.coverImage?.url) {
    return {
      url: event.design.coverImage.url,
      publicId: event.design.coverImage.publicId,
    };
  }
  const firstGallery = (event?.gallery || []).find((photo) => photo?.url);
  if (firstGallery) {
    return { url: firstGallery.url, publicId: firstGallery.publicId };
  }
  return null;
}

export function albumShareSource(album) {
  if (!album) return null;
  const coverId = album.coverPhotoId ? String(album.coverPhotoId) : null;
  const photos = Array.isArray(album.photos) ? album.photos : [];
  const selected = coverId ? photos.find((p) => String(p._id) === coverId) : null;
  const first = selected || [...photos].sort((a, b) => (a.order || 0) - (b.order || 0))[0];
  if (!first?.url) return null;
  return { url: first.url, publicId: first.publicId };
}

function buildFallbackBackground() {
  return Buffer.from(
    `<svg width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#121826"/>
          <stop offset="55%" stop-color="#2a2232"/>
          <stop offset="100%" stop-color="#7b5f39"/>
        </linearGradient>
      </defs>
      <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#bg)"/>
      <circle cx="1060" cy="84" r="210" fill="#B08D57" opacity="0.16"/>
      <circle cx="150" cy="590" r="250" fill="#FFFFFF" opacity="0.05"/>
    </svg>`,
  );
}

function buildOverlaySvg({ eyebrow, lines, subline }) {
  const longestLine = Math.max(1, ...lines.map((line) => line.length));
  const fontSize = longestLine > 30 ? 46 : longestLine > 24 ? 54 : 64;
  const lineHeight = Math.round(fontSize * 1.08);
  const blockHeight = lines.length * lineHeight;
  const firstLineY = Math.round((OG_IMAGE_HEIGHT - blockHeight) / 2 + fontSize + 24);

  const textNodes = lines
    .map(
      (line, index) =>
        `<text x="600" y="${firstLineY + index * lineHeight}" text-anchor="middle" font-family='${OVERLAY_FONT}' font-size="${fontSize}" font-weight="700" fill="#FFFFFF">${line}</text>`,
    )
    .join('');

  return Buffer.from(
    `<svg width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0F17" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#0B0F17" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0F17" stop-opacity="0"/>
          <stop offset="45%" stop-color="#0B0F17" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="#0B0F17" stop-opacity="0.92"/>
        </linearGradient>
      </defs>
      <rect width="${OG_IMAGE_WIDTH}" height="250" fill="url(#top)"/>
      <rect y="260" width="${OG_IMAGE_WIDTH}" height="370" fill="url(#bottom)"/>
      <text x="600" y="104" text-anchor="middle" font-family='${OVERLAY_FONT}' font-size="22" font-weight="600" letter-spacing="6" fill="#E7C980">${eyebrow}</text>
      ${textNodes}
      ${subline ? `<text x="600" y="562" text-anchor="middle" font-family='${OVERLAY_FONT}' font-size="26" font-weight="500" fill="#F4F1EA">${subline}</text>` : ''}
      <text x="600" y="606" text-anchor="middle" font-family='${OVERLAY_FONT}' font-size="16" font-weight="600" letter-spacing="4" fill="#D9C8A6">MON CELEBRA</text>
    </svg>`,
  );
}

async function buildBaseImageFromSource(source, slug) {
  if (source) {
    try {
      const bytes = await fetchImageBytes(source);
      return await sharp(bytes)
        .rotate()
        .resize(OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, { fit: 'cover', position: 'centre' })
        .toBuffer();
    } catch (error) {
      logger.warn(`Image OG source indisponible pour ${slug || 'share'}: ${error.message}`);
    }
  }
  return sharp(buildFallbackBackground()).png().toBuffer();
}

async function renderJpeg(base, overlay) {
  let candidate = null;
  for (const quality of JPEG_QUALITIES) {
    candidate = await sharp(base)
      .composite([{ input: overlay, top: 0, left: 0 }])
      .flatten({ background: '#0B0F17' })
      .jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' })
      .toBuffer();

    if (candidate.length <= OG_IMAGE_MAX_BYTES) break;
  }
  return candidate;
}

function eventOverlay(event) {
  return buildOverlaySvg({
    eyebrow: escapeXml(buildOgImageEyebrow(event)),
    lines: buildOgImageLines(event).map(escapeXml),
    subline: escapeXml(buildOgImageSubline(event)),
  });
}

function albumOverlay(album) {
  const subline = album?.date
    ? escapeXml(
        new Intl.DateTimeFormat('fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'Africa/Dakar',
        }).format(new Date(album.date)),
      )
    : '';
  return buildOverlaySvg({
    eyebrow: 'ALBUM PHOTO',
    lines: [escapeXml(album?.name || 'Album photo')],
    subline,
  });
}

export async function composeOgImage(event) {
  const [base, overlay] = await Promise.all([
    buildBaseImageFromSource(shareSource(event), event?.slug),
    Promise.resolve(eventOverlay(event)),
  ]);
  const buffer = await renderJpeg(base, overlay);

  return {
    buffer,
    format: 'jpeg',
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    bytes: buffer.length,
  };
}

export async function composeAlbumOgImage(album) {
  const base = await buildBaseImageFromSource(albumShareSource(album), album?.slug);
  const overlay = albumOverlay(album);
  const buffer = await renderJpeg(base, overlay);

  return {
    buffer,
    format: 'jpeg',
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    bytes: buffer.length,
  };
}

/** Invalide l'image OG d'un evenement apres un changement de galerie/couverture. */
export async function invalidateEventShareImage(event) {
  const previousPublicId = event.share?.imagePublicId;
  const version = (Number(event.share?.version) || 0) + 1;
  event.set('share', {
    imageUrl: null,
    imagePublicId: null,
    version,
    updatedAt: null,
  });
  await event.save();
  if (previousPublicId) await deleteImage(previousPublicId).catch(() => {});
  return event;
}

export function withShareVersion(url, version) {
  if (!url) return null;
  const value = Number(version) || 0;
  if (!value) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${value}`;
}

/**
 * Genere et stocke l'image Open Graph de l'evenement. La version est
 * incrementee pour invalider les caches WhatsApp/Facebook.
 */
export async function refreshEventShareImage(event, { incrementVersion = true } = {}) {
  const previousPublicId = event.share?.imagePublicId;
  const currentVersion = Number(event.share?.version) || 0;
  const version = incrementVersion ? currentVersion + 1 : Math.max(1, currentVersion);

  const image = await composeOgImage(event);
  const stored = await uploadImage(image.buffer, {
    folder: `moncelebra/events/${event._id}/share`,
    extension: 'jpg',
  });

  event.set('share', {
    imageUrl: withShareVersion(stored.url, version),
    imagePublicId: stored.publicId,
    version,
    updatedAt: new Date(),
  });

  try {
    await event.save();
  } catch (error) {
    await deleteImage(stored.publicId).catch(() => {});
    throw error;
  }

  if (previousPublicId && previousPublicId !== stored.publicId) {
    await deleteImage(previousPublicId).catch(() => {});
  }

  return event;
}

export async function deleteEventShareImage(event) {
  const publicId = event.share?.imagePublicId;
  if (publicId) await deleteImage(publicId).catch(() => {});
}
