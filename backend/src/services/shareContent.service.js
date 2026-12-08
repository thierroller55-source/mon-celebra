import { CATEGORIES, PLACE_TYPE_LABELS } from '../config/constants.js';
import { SITE_DESCRIPTION } from './share.service.js';

const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((category) => [category.slug, category]));

const LOCALE_BY_LANGUAGE = Object.freeze({
  fr: 'fr-FR',
  en: 'en-GB',
  wo: 'fr-FR',
});

function normalizeWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function truncateShareText(value, maxLength) {
  const text = normalizeWhitespace(value);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function eventCategoryLabel(event) {
  const category = CATEGORY_BY_SLUG.get(String(event?.category || '').toLowerCase());
  if (category) return category.name;
  return normalizeWhitespace(event?.category) || 'Evenement';
}

export function eventNames(event) {
  const details = event?.details || {};
  const names = [];
  const add = (value) => {
    const name = normalizeWhitespace(value);
    if (name) names.push(name);
  };

  switch (event?.category) {
    case 'mariage':
      add(details.groomName);
      add(details.brideName);
      break;
    case 'fiancailles':
      add(details.partner1Name);
      add(details.partner2Name);
      break;
    case 'anniversaire':
      add(details.celebrantName);
      break;
    case 'bapteme':
      add(details.babyName);
      break;
    case 'graduation':
      add(details.graduateName);
      break;
    case 'baby-shower':
      add(details.parentsNames);
      break;
    case 'inauguration':
      add(details.establishmentName);
      break;
    case 'commemoration':
      add(details.commemoratedName);
      break;
    default:
      add(details.celebrantName);
      add(details.graduateName);
      add(details.commemoratedName);
      add(details.establishmentName);
      break;
  }

  return names;
}

export function eventNamesLabel(event) {
  const names = eventNames(event);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export function eventDateLabel(event) {
  if (!event?.date) return '';
  const date = new Date(event.date);
  if (Number.isNaN(date.getTime())) return '';

  const locale = LOCALE_BY_LANGUAGE[event.language] || LOCALE_BY_LANGUAGE.fr;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Dakar',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function eventPlaceLabel(event) {
  const candidates = [event?.location, ...(event?.locations || [])].filter(Boolean);
  for (const location of candidates) {
    const label =
      normalizeWhitespace(location.label) ||
      normalizeWhitespace(location.name) ||
      normalizeWhitespace(location.address);
    if (label) return label;
  }
  return '';
}

export function eventPlaceTypeLabel(event) {
  const type = event?.location?.type;
  return PLACE_TYPE_LABELS[type] || '';
}

export function buildShareTitle(event) {
  const category = eventCategoryLabel(event);
  const names = eventNamesLabel(event);
  const title = normalizeWhitespace(event?.title);

  // Un titre personnalise est conserve. Seuls les titres vides ou reduits au
  // nom de categorie (ex. « Mariage ») sont enrichis avec les noms.
  const isGeneric = !title || title.toLowerCase() === category.toLowerCase();
  if (isGeneric && names) return truncateShareText(`${category} de ${names}`, 70);
  return truncateShareText(title || (names ? `${category} de ${names}` : category), 70);
}

export function buildShareDescription(event) {
  const tagline = normalizeWhitespace(event?.tagline);
  if (tagline) return truncateShareText(tagline, 160);

  const parts = [eventDateLabel(event), eventPlaceLabel(event)].filter(Boolean);
  if (parts.length > 0) return truncateShareText(parts.join(' · '), 160);

  const description = normalizeWhitespace(event?.description);
  if (description) return truncateShareText(description, 160);

  return truncateShareText(SITE_DESCRIPTION, 160);
}

/** Lignes principales affichees sur l'image Open Graph. */
export function buildOgImageLines(event) {
  const names = eventNames(event);
  if (names.length === 0) {
    return [truncateShareText(event?.title || eventCategoryLabel(event), 48)];
  }
  if (names.length === 1) return [truncateShareText(names[0], 34)];

  const [first, ...rest] = names;
  const second = rest.join(' & ');
  return [truncateShareText(first, 34), truncateShareText(second, 34)].filter(Boolean);
}

export function buildOgImageSubline(event) {
  return truncateShareText(
    [eventDateLabel(event), eventPlaceLabel(event)].filter(Boolean).join('  •  '),
    72,
  );
}

export function buildOgImageEyebrow(event) {
  return truncateShareText(eventCategoryLabel(event).toUpperCase(), 32);
}
