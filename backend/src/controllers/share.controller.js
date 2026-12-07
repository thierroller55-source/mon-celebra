import { Event } from '../models/Event.js';
import { env } from '../config/env.js';
import { APP_NAME } from '../config/brand.js';
import { EVENT_STATUS, EVENT_VISIBILITY } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  SITE_DESCRIPTION,
  isSocialBot,
  renderShareHtml,
} from '../services/share.service.js';

const DEFAULT_SHARE_IMAGE = '/og-default.png';
const DEFAULT_SHARE_IMAGE_WIDTH = 1200;
const DEFAULT_SHARE_IMAGE_HEIGHT = 630;

function eventPageUrl(event, slug) {
  const language = ['fr', 'en', 'wo'].includes(event?.language) ? event.language : 'fr';
  return `${env.clientUrl}/${language}/e/${encodeURIComponent(slug)}`;
}

/** Image de partage : affiche composee, affiche source, image principale, couverture. */
function pickShareImage(event) {
  return (
    event?.poster?.composedUrl ||
    event?.poster?.sourceUrl ||
    event?.mainImage?.url ||
    event?.design?.coverImage?.url ||
    null
  );
}

/** Description courte et dynamique, a defaut la description du site. */
function buildShareDescription(event) {
  if (event?.tagline) return event.tagline;
  if (event?.description) return event.description;

  const details = event?.details || {};
  const couple =
    details.groomName && details.brideName
      ? `${details.groomName} & ${details.brideName}`
      : null;
  const celebrated =
    couple ||
    details.celebrantName ||
    details.babyName ||
    details.graduateName ||
    details.establishmentName ||
    details.commemoratedName ||
    null;

  if (celebrated) {
    return `Decouvrez l'invitation de ${celebrated} : informations, programme, lieu et tous les details de l'evenement.`;
  }
  return SITE_DESCRIPTION;
}

/**
 * Apercu Open Graph pour les robots sociaux.
 * - robot : HTML avec les balises OG (ou page neutre si evenement protege).
 * - navigateur : redirection vers la page publique de la SPA.
 */
export const getEventSharePage = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const event = slug ? await Event.findOne({ slug }) : null;
  const pageUrl = eventPageUrl(event, slug);

  if (!isSocialBot(req.get('user-agent'))) {
    res.redirect(302, pageUrl);
    return;
  }

  const isPublished = event?.status === EVENT_STATUS.PUBLISHED;
  if (!isPublished) {
    res
      .status(404)
      .type('html')
      .send(
        renderShareHtml({
          title: APP_NAME,
          description: SITE_DESCRIPTION,
          pageUrl,
          robots: 'noindex, nofollow',
        }),
      );
    return;
  }

  const isProtected =
    event.visibility === EVENT_VISIBILITY.PRIVATE ||
    event.visibility === EVENT_VISIBILITY.PASSWORD;

  if (isProtected) {
    res
      .type('html')
      .send(
        renderShareHtml({
          title: APP_NAME,
          description: SITE_DESCRIPTION,
          pageUrl,
          robots: 'noindex, nofollow',
        }),
      );
    return;
  }

  const ownImage = pickShareImage(event);
  const imageUrl = ownImage || `${env.clientUrl}${DEFAULT_SHARE_IMAGE}`;

  res.type('html').send(
    renderShareHtml({
      title: event.title || APP_NAME,
      description: buildShareDescription(event),
      pageUrl,
      imageUrl,
      imageWidth: ownImage ? null : DEFAULT_SHARE_IMAGE_WIDTH,
      imageHeight: ownImage ? null : DEFAULT_SHARE_IMAGE_HEIGHT,
      imageAlt: event.title || APP_NAME,
      language: event.language,
      robots: 'index, follow',
    }),
  );
});
