import sharp from 'sharp';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { OG_IMAGE_HEIGHT, OG_IMAGE_MAX_BYTES, OG_IMAGE_WIDTH } from './ogImage.service.js';

const WHATSAPP_UA =
  'WhatsApp/2.24.1.79 A';
const MAX_REDIRECTS = 4;
const REQUEST_TIMEOUT_MS = 20000;

function decodeHtml(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'");
}

function metaContent(tag, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'i');
  return pattern.exec(tag)?.[1] || '';
}

function parseShareHtml(html) {
  const tags = {};
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = metaContent(tag, 'property') || metaContent(tag, 'name');
    const content = metaContent(tag, 'content');
    if (key && content && !(key in tags)) tags[key] = decodeHtml(content);
  }

  const canonical =
    /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1] ||
    /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["']/i.exec(html)?.[1] ||
    null;

  return { tags, canonical: canonical ? decodeHtml(canonical) : null };
}

async function fetchPage(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const chain = [];
  let current = url;
  let response;

  try {
    for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt += 1) {
      response = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': WHATSAPP_UA,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        },
      });

      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        chain.push(current);
        current = new URL(location, current).href;
        continue;
      }
      break;
    }

    return {
      response,
      finalUrl: current,
      redirects: chain,
      html: await response.text(),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function inspectImage(imageUrl) {
  if (!imageUrl) return { ok: true, skipped: true };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(imageUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': WHATSAPP_UA },
    });
    if (!response.ok) {
      return { ok: false, status: response.status, error: 'IMAGE_HTTP_ERROR' };
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const metadata = await sharp(buffer).metadata();
    const type = (response.headers.get('content-type') || '').split(';')[0].trim();
    const format = String(metadata.format || '').toLowerCase();
    const isJpeg = type === 'image/jpeg' || format === 'jpeg' || format === 'jpg';

    return {
      ok:
        isJpeg &&
        metadata.width === OG_IMAGE_WIDTH &&
        metadata.height === OG_IMAGE_HEIGHT &&
        buffer.length <= OG_IMAGE_MAX_BYTES,
      url: imageUrl,
      status: response.status,
      type,
      format,
      width: metadata.width,
      height: metadata.height,
      bytes: buffer.length,
      maxBytes: OG_IMAGE_MAX_BYTES,
      dimensionsOk: metadata.width === OG_IMAGE_WIDTH && metadata.height === OG_IMAGE_HEIGHT,
      weightOk: buffer.length <= OG_IMAGE_MAX_BYTES,
      jpeg: isJpeg,
    };
  } finally {
    clearTimeout(timer);
  }
}

function pageUrlFor(event) {
  const language = ['fr', 'en', 'wo'].includes(event?.language) ? event.language : 'fr';
  return `${env.clientUrl}/${language}/e/${encodeURIComponent(event.slug)}`;
}

/**
 * Rejoue l'apercu exactement comme WhatsApp : requete HTTP avec son User-Agent,
 * lecture des balises Open Graph et verification de l'image.
 */
export async function checkEventShare(event) {
  if (!event?.slug) throw ApiError.badRequest('Evenement invalide.', 'INVALID_EVENT');

  const pageUrl = pageUrlFor(event);
  const version = Number(event.share?.version) || 0;
  const bust = `${version}-${Date.now()}`;
  const fetchUrl = `${pageUrl}?v=${encodeURIComponent(bust)}`;
  const startedAt = Date.now();

  let page;
  try {
    page = await fetchPage(fetchUrl);
  } catch (error) {
    throw ApiError.badRequest(
      `Impossible de verifier l'apercu : ${error.name === 'AbortError' ? 'delai depasse' : error.message}`,
      'SHARE_CHECK_FAILED',
    );
  }

  const elapsedMs = Date.now() - startedAt;
  const { tags, canonical } = parseShareHtml(page.html);

  let image = { ok: true, skipped: true };
  if (tags['og:image']) {
    try {
      image = await inspectImage(tags['og:image']);
    } catch (error) {
      image = {
        ok: false,
        url: tags['og:image'],
        error: error.name === 'AbortError' ? 'IMAGE_TIMEOUT' : error.message,
      };
    }
  }

  const effectiveUrl = tags['og:url'] || canonical || pageUrl;
  const checks = [
    { key: 'status', ok: page.response?.status === 200, value: page.response?.status },
    {
      key: 'noRedirect',
      ok: page.redirects.length === 0,
      value: page.redirects.length,
    },
    {
      key: 'title',
      ok: Boolean(tags['og:title']) && tags['og:title'].length <= 70,
      value: tags['og:title'] || '',
      max: 70,
    },
    {
      key: 'description',
      ok: Boolean(tags['og:description']) && tags['og:description'].length <= 160,
      value: tags['og:description'] || '',
      max: 160,
    },
    { key: 'type', ok: tags['og:type'] === 'website', value: tags['og:type'] || '' },
    { key: 'siteName', ok: Boolean(tags['og:site_name']), value: tags['og:site_name'] || '' },
    { key: 'url', ok: !String(effectiveUrl).includes('?v='), value: effectiveUrl },
    { key: 'image', ok: Boolean(tags['og:image']), value: tags['og:image'] || '' },
    {
      key: 'imageType',
      ok: tags['og:image:type'] === 'image/jpeg',
      value: tags['og:image:type'] || '',
    },
    {
      key: 'imageDimensions',
      ok:
        tags['og:image:width'] === String(OG_IMAGE_WIDTH) &&
        tags['og:image:height'] === String(OG_IMAGE_HEIGHT),
      value: `${tags['og:image:width'] || '?'}x${tags['og:image:height'] || '?'}`,
    },
    { key: 'imagePayload', ok: Boolean(image.ok), value: image },
    {
      key: 'twitterCard',
      ok: tags['twitter:card'] === 'summary_large_image',
      value: tags['twitter:card'] || '',
    },
  ];

  return {
    ok: checks.every((check) => check.ok),
    url: pageUrl,
    fetchUrl,
    finalUrl: page.finalUrl,
    redirects: page.redirects,
    status: page.response?.status || 0,
    elapsedMs,
    tags,
    canonical,
    image,
    checks,
  };
}
