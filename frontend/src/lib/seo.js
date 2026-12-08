import { APP_NAME } from './brand.js';

const PUBLIC_BASE = (
  import.meta.env.VITE_PUBLIC_URL || 'https://mon-celebra.vercel.app'
).replace(/\/+$/, '');

function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr, key) {
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function upsertLink(rel, href, hreflang) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/** Applique les metadonnees SEO/Open Graph d'un evenement public. */
const OG_LOCALES = { fr: 'fr_FR', en: 'en_US', wo: 'wo_SN' };

export function applyEventSeo(event) {
  const lang = ['fr', 'en', 'wo'].includes(event?.language) ? event.language : 'fr';
  const slug = event?.slug;
  const pageUrl = `${PUBLIC_BASE}/${lang}/e/${slug}`;
  const title = event?.title || APP_NAME;
  const description = event?.tagline || event?.description || title;
  const image =
    event?.share?.imageUrl ||
    event?.poster?.composedUrl ||
    event?.poster?.sourceUrl ||
    event?.mainImage?.url ||
    event?.design?.coverImage?.url ||
    `${PUBLIC_BASE}/og-default.jpg`;
  const imageIsShareJpeg =
    Boolean(event?.share?.imageUrl) || image === `${PUBLIC_BASE}/og-default.jpg`;

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:site_name', APP_NAME);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:url', pageUrl);
  upsertMeta('property', 'og:locale', OG_LOCALES[lang]);
  upsertMeta('property', 'og:image', image);
  if (imageIsShareJpeg) {
    upsertMeta('property', 'og:image:type', 'image/jpeg');
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
  } else {
    removeMeta('property', 'og:image:type');
    removeMeta('property', 'og:image:width');
    removeMeta('property', 'og:image:height');
  }
  upsertMeta('property', 'og:image:alt', title);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);
  upsertMeta('name', 'twitter:image:alt', title);

  upsertLink('canonical', pageUrl);
  ['fr', 'en', 'wo'].forEach((code) =>
    upsertLink('alternate', `${PUBLIC_BASE}/${code}/e/${slug}`, code),
  );
  upsertLink('alternate', `${PUBLIC_BASE}/e/${slug}`, 'x-default');

  const isPrivate = event?.visibility === 'password' || event?.visibility === 'private';
  upsertMeta('name', 'robots', isPrivate ? 'noindex, nofollow' : 'index, follow');
}

/** Remet les metadonnees par defaut (pages privees / non evenementielles). */
export function applyNoindex() {
  upsertMeta('name', 'robots', 'noindex, nofollow');
}
