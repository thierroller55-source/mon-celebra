import { Event } from '../models/Event.js';
import { Album } from '../models/Album.js';
import { env } from '../config/env.js';
import { APP_NAME } from '../config/brand.js';
import { EVENT_STATUS, EVENT_VISIBILITY } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import {
  SITE_DESCRIPTION,
  isSocialBot,
  renderShareHtml,
} from '../services/share.service.js';
import {
  buildShareDescription,
  buildShareTitle,
} from '../services/shareContent.service.js';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  refreshEventShareImage,
} from '../services/ogImage.service.js';
import { refreshAlbumShareImage } from '../services/album.service.js';

const DEFAULT_SHARE_IMAGE = '/og-default.jpg';

function eventPageUrl(event, slug) {
  const language = ['fr', 'en', 'wo'].includes(event?.language) ? event.language : 'fr';
  return `${env.clientUrl}/${language}/e/${encodeURIComponent(slug)}`;
}

function albumPageUrl(slug) {
  return `${env.clientUrl}/album/${encodeURIComponent(slug)}`;
}

function defaultImageUrl() {
  return `${env.clientUrl}${DEFAULT_SHARE_IMAGE}`;
}

function setShareCache(res, { indexable }) {
  res.set(
    'Cache-Control',
    indexable
      ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
      : 'public, max-age=0, s-maxage=30, stale-while-revalidate=60',
  );
  res.set('CDN-Cache-Control', indexable ? 'max-age=60' : 'max-age=30');
  res.set('Vary', 'User-Agent');
}

function renderGeneric(res, { event, pageUrl, status = 200 }) {
  setShareCache(res, { indexable: false });
  res
    .status(status)
    .type('html')
    .send(
      renderShareHtml({
        title: `Invitation ${APP_NAME}`,
        description: SITE_DESCRIPTION,
        pageUrl,
        imageUrl: defaultImageUrl(),
        imageWidth: OG_IMAGE_WIDTH,
        imageHeight: OG_IMAGE_HEIGHT,
        imageAlt: `Invitation ${APP_NAME}`,
        language: event?.language,
        robots: 'noindex, nofollow',
      }),
    );
}

function renderAlbumGeneric(res, { pageUrl, status = 200 }) {
  setShareCache(res, { indexable: false });
  res
    .status(status)
    .type('html')
    .send(
      renderShareHtml({
        title: `Album photo ${APP_NAME}`,
        description: "Découvrez cet album photo sur Mon Celebra.",
        pageUrl,
        imageUrl: defaultImageUrl(),
        imageWidth: OG_IMAGE_WIDTH,
        imageHeight: OG_IMAGE_HEIGHT,
        imageAlt: `Album photo ${APP_NAME}`,
        language: 'fr',
        robots: 'noindex, nofollow',
      }),
    );
}

/**
 * Apercu Open Graph pour les robots sociaux.
 * - robot : HTML avec les balises OG (200 generique si non publiable).
 * - navigateur : redirection vers la page publique de la SPA.
 */

export const getAlbumSharePage = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const album = slug ? await Album.findOne({ slug, isActive: true }) : null;
  const pageUrl = albumPageUrl(slug);

  if (!isSocialBot(req.get('user-agent'))) {
    res.set('Cache-Control', 'no-store');
    res.redirect(302, pageUrl);
    return;
  }

  if (!album) {
    renderAlbumGeneric(res, { pageUrl, status: 404 });
    return;
  }

  // Album protege ou sans photo : apercu neutre avec l'image par defaut « Mon Celebra ».
  // Le titre et la description de l'album ne sont pas divulgues.
  if (album.isProtected || !album.coverPhoto) {
    renderAlbumGeneric(res, { pageUrl, status: 200 });
    return;
  }

  if (!album.share?.imageUrl) {
    try {
      await refreshAlbumShareImage(album);
    } catch (error) {
      logger.warn(`Generation OG album impossible pour ${slug}: ${error.message}`);
    }
  }

  const title = album.name || `Album photo ${APP_NAME}`;
  const description = album.description || "Découvrez cet album photo sur Mon Celebra.";
  const imageUrl = album.share?.imageUrl || defaultImageUrl();

  setShareCache(res, { indexable: false });
  res.type('html').send(
    renderShareHtml({
      title,
      description,
      pageUrl,
      imageUrl,
      imageWidth: OG_IMAGE_WIDTH,
      imageHeight: OG_IMAGE_HEIGHT,
      imageType: 'image/jpeg',
      imageAlt: title,
      language: 'fr',
      robots: 'noindex, nofollow',
    }),
  );
});

export const getEventSharePage = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const event = slug ? await Event.findOne({ slug, isDeleted: { $ne: true } }) : null;
  const pageUrl = eventPageUrl(event, slug);

  if (!isSocialBot(req.get('user-agent'))) {
    res.set('Cache-Control', 'no-store');
    res.redirect(302, pageUrl);
    return;
  }

  if (!event) {
    renderGeneric(res, { event: null, pageUrl, status: 404 });
    return;
  }

  const isPublished = event.status === EVENT_STATUS.PUBLISHED;
  const isProtected =
    event.visibility === EVENT_VISIBILITY.PRIVATE ||
    event.visibility === EVENT_VISIBILITY.PASSWORD;

  if (!isPublished || isProtected) {
    renderGeneric(res, { event, pageUrl });
    return;
  }

  if (!event.share?.imageUrl) {
    try {
      await refreshEventShareImage(event);
    } catch (error) {
      logger.warn(`Generation OG impossible pour ${slug}: ${error.message}`);
    }
  }

  const title = buildShareTitle(event);
  const imageUrl = event.share?.imageUrl || defaultImageUrl();

  setShareCache(res, { indexable: true });
  res.type('html').send(
    renderShareHtml({
      title,
      description: buildShareDescription(event),
      pageUrl,
      imageUrl,
      imageWidth: OG_IMAGE_WIDTH,
      imageHeight: OG_IMAGE_HEIGHT,
      imageType: 'image/jpeg',
      imageAlt: title,
      language: event.language,
      robots: 'index, follow',
    }),
  );
});
