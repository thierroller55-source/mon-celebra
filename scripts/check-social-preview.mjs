#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import sharp from 'sharp';

const DEFAULT_CASES = 'scripts/social-preview.cases.json';
const DEFAULT_TIMEOUT = 20000;
const DEFAULT_DELAY = 120;

const BOT_HEADERS = {
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const [key, inline] = token.slice(2).split('=');
    if (inline !== undefined) {
      args[key] = inline;
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args[key] = argv[i + 1];
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function decodeEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function parseAttrs(tag) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match = re.exec(tag);
  while (match) {
    attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
    match = re.exec(tag);
  }
  return attrs;
}

function parseHtml(html, finalUrl) {
  const meta = {};
  const metaList = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = parseAttrs(tag);
    const key = (attrs.property || attrs.name || '').toLowerCase();
    if (!key) continue;
    const content = attrs.content || '';
    metaList.push({ key, content });
    if (!meta[key]) meta[key] = [];
    meta[key].push(content);
  }

  let canonical = '';
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const attrs = parseAttrs(tag);
    const rel = (attrs.rel || '').toLowerCase().split(/\s+/);
    if (rel.includes('canonical')) {
      canonical = attrs.href || '';
      break;
    }
  }

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const titleTag = titleMatch ? decodeEntities(titleMatch[1].trim()) : '';

  return { meta, metaList, canonical, titleTag, finalUrl };
}

function first(meta, key) {
  return meta[key]?.[0] || '';
}

function metaDupes(meta) {
  return Object.entries(meta)
    .filter(([key]) => key.startsWith('og:') || key.startsWith('twitter:'))
    .filter(([, values]) => values.length > 1)
    .map(([key, values]) => `${key} (${values.length})`);
}

function resolveUrl(value, baseUrl) {
  if (!value) return '';
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return value;
  }
}

async function fetchWithChain(url, userAgent, timeoutMs) {
  const chain = [];
  let current = url;
  const startedAt = performance.now();
  for (let hop = 0; hop < 6; hop += 1) {
    const started = performance.now();
    const response = await fetch(current, {
      method: 'GET',
      redirect: 'manual',
      headers: { ...BOT_HEADERS, 'user-agent': userAgent },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const elapsedMs = performance.now() - started;
    const headers = Object.fromEntries(response.headers.entries());
    const location = response.headers.get('location') || '';
    chain.push({ url: current, status: response.status, location, elapsedMs, headers });
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    const body = await response.text();
    return {
      requestedUrl: url,
      finalUrl: current,
      status: response.status,
      headers,
      body,
      elapsedMs: performance.now() - startedAt,
      redirects: chain.length - 1,
      chain,
    };
  }
  throw new Error(`Trop de redirections pour ${url}`);
}

async function inspectImage(imageUrl, userAgent, timeoutMs) {
  if (!imageUrl) return null;
  try {
    const response = await fetch(imageUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'user-agent': userAgent, accept: 'image/*' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    const headers = Object.fromEntries(response.headers.entries());
    let metadata = null;
    let metadataError = '';
    try {
      const imageMeta = await sharp(buffer).metadata();
      metadata = {
        format: imageMeta.format,
        width: imageMeta.width,
        height: imageMeta.height,
      };
    } catch (error) {
      metadataError = error.message;
    }
    return {
      url: imageUrl,
      status: response.status,
      headers,
      bytes: buffer.length,
      metadata,
      metadataError,
    };
  } catch (error) {
    return { url: imageUrl, error: error.message };
  }
}

function addCheck(checks, name, ok, expected, actual, scope = 'target') {
  checks.push({ name, ok: Boolean(ok), expected, actual, scope });
}

function textLength(value) {
  return Array.from(String(value || '')).length;
}

function cacheIsShared(headers) {
  const cacheControl = (headers['cache-control'] || '').toLowerCase();
  const vercelCache = (headers['x-vercel-cache'] || '').toLowerCase();
  const age = Number.parseInt(headers.age || '0', 10);
  return cacheControl.includes('s-maxage=') || vercelCache.includes('hit') || age > 0;
}

function contentTypeMatches(actual, expectedFormat) {
  const type = String(actual || '').toLowerCase();
  if (expectedFormat === 'jpeg') return type.startsWith('image/jpeg');
  if (expectedFormat === 'png') return type.startsWith('image/png');
  if (expectedFormat === 'webp') return type.startsWith('image/webp');
  return type.includes(expectedFormat || '');
}

function evaluate({ caseDef, mode, kind, sample, warm, image, parsed, expectedCanonical }) {
  const expect = caseDef[mode] || {};
  const checks = [];
  const isFront = kind !== 'api';
  const expectedStatus = isFront ? expect.frontStatus : expect.apiStatus;

  if (expect.frontStatus !== undefined && isFront) {
    addCheck(checks, 'status', sample.status === expect.frontStatus, expect.frontStatus, sample.status, mode);
  }
  if (expect.apiStatus !== undefined && !isFront) {
    addCheck(checks, 'status', sample.status === expect.apiStatus, expect.apiStatus, sample.status, mode);
  }
  if (expect.robots) {
    const robots = first(parsed.meta, 'robots');
    addCheck(
      checks,
      'robots',
      robots.toLowerCase().includes(String(expect.robots).toLowerCase()),
      expect.robots,
      robots,
      mode,
    );
  }
  if (expect.redirectsMax !== undefined) {
    addCheck(
      checks,
      'redirects',
      sample.redirects <= expect.redirectsMax,
      `<= ${expect.redirectsMax}`,
      sample.redirects,
      mode,
    );
  }
  if (expect.imageAbsent) {
    const imageUrl = first(parsed.meta, 'og:image');
    addCheck(checks, 'og:image absent', !imageUrl, 'absent', imageUrl || 'absent', mode);
  }

  if (caseDef.forbidden?.length) {
    const htmlLower = sample.body.toLowerCase();
    for (const token of caseDef.forbidden) {
      addCheck(
        checks,
        `fuite: ${token}`,
        !htmlLower.includes(String(token).toLowerCase()),
        'absent',
        htmlLower.includes(String(token).toLowerCase()) ? 'present' : 'absent',
        mode,
      );
    }
  }

  if (mode === 'target') {
    if (isFront && expect.maxColdMs !== undefined) {
      addCheck(
        checks,
        'temps froid',
        sample.elapsedMs <= expect.maxColdMs,
        `<= ${expect.maxColdMs} ms`,
        `${Math.round(sample.elapsedMs)} ms`,
      );
    }
    if (isFront && expect.maxWarmMs !== undefined && warm) {
      addCheck(
        checks,
        'temps chaud',
        warm.elapsedMs <= expect.maxWarmMs,
        `<= ${expect.maxWarmMs} ms`,
        `${Math.round(warm.elapsedMs)} ms`,
      );
    }
    if (isFront && expect.cache === 'shared' && warm) {
      addCheck(
        checks,
        'cache partagé',
        cacheIsShared(warm.headers),
        'HIT/s-maxage/age',
        `${warm.headers['x-vercel-cache'] || ''} ${warm.headers['cache-control'] || ''}`,
      );
    }

    const imageUrl = resolveUrl(first(parsed.meta, 'og:image'), sample.finalUrl);
    if (expect.requireImage) {
      addCheck(checks, 'og:image présent', Boolean(imageUrl), 'présent', imageUrl || 'absent');
      addCheck(checks, 'og:image HTTPS', imageUrl.startsWith('https://'), 'https://', imageUrl);
    }
    if (expect.image) {
      addCheck(checks, 'image HTTP', image?.status === 200, 200, image?.status ?? 'erreur');
      addCheck(
        checks,
        'image type',
        contentTypeMatches(image?.headers?.['content-type'], expect.image.format),
        `image/${expect.image.format}`,
        image?.headers?.['content-type'] || '',
      );
      addCheck(
        checks,
        'image poids',
        image?.bytes <= expect.image.maxBytes,
        `<= ${expect.image.maxBytes} octets`,
        `${image?.bytes ?? '?'} octets`,
      );
      addCheck(
        checks,
        'image dimensions',
        image?.metadata?.width === expect.image.width && image?.metadata?.height === expect.image.height,
        `${expect.image.width}x${expect.image.height}`,
        `${image?.metadata?.width ?? '?'}x${image?.metadata?.height ?? '?'}`,
      );
      addCheck(
        checks,
        'og:image:type',
        (first(parsed.meta, 'og:image:type') || '').startsWith(`image/${expect.image.format}`),
        `image/${expect.image.format}`,
        first(parsed.meta, 'og:image:type') || 'absent',
      );
      addCheck(
        checks,
        'og:image:width',
        first(parsed.meta, 'og:image:width') === String(expect.image.width),
        String(expect.image.width),
        first(parsed.meta, 'og:image:width') || 'absent',
      );
      addCheck(
        checks,
        'og:image:height',
        first(parsed.meta, 'og:image:height') === String(expect.image.height),
        String(expect.image.height),
        first(parsed.meta, 'og:image:height') || 'absent',
      );
      addCheck(
        checks,
        'og:image:alt',
        Boolean(first(parsed.meta, 'og:image:alt')),
        'présent',
        first(parsed.meta, 'og:image:alt') || 'absent',
      );
      addCheck(
        checks,
        'twitter:image',
        Boolean(first(parsed.meta, 'twitter:image')),
        'présent',
        first(parsed.meta, 'twitter:image') || 'absent',
      );
    }
    if (expect.imageMustBeGeneric) {
      const lowerUrl = String(imageUrl).toLowerCase();
      for (const token of caseDef.imageForbidden || []) {
        addCheck(
          checks,
          `image générique: ${token}`,
          !lowerUrl.includes(String(token).toLowerCase()),
          'absent',
          lowerUrl.includes(String(token).toLowerCase()) ? 'présent' : 'absent',
        );
      }
    }
    if (expect.ogType) {
      addCheck(checks, 'og:type', first(parsed.meta, 'og:type') === expect.ogType, expect.ogType, first(parsed.meta, 'og:type') || 'absent');
    }
    if (expect.twitterCard) {
      addCheck(
        checks,
        'twitter:card',
        first(parsed.meta, 'twitter:card') === expect.twitterCard,
        expect.twitterCard,
        first(parsed.meta, 'twitter:card') || 'absent',
      );
    }
    if (expect.siteName) {
      addCheck(
        checks,
        'og:site_name',
        first(parsed.meta, 'og:site_name') === expect.siteName,
        expect.siteName,
        first(parsed.meta, 'og:site_name') || 'absent',
      );
    }
    if (expect.locale) {
      addCheck(checks, 'og:locale', first(parsed.meta, 'og:locale') === expect.locale, expect.locale, first(parsed.meta, 'og:locale') || 'absent');
    }
    if (expect.titleMax) {
      const title = first(parsed.meta, 'og:title');
      addCheck(checks, 'og:title présent', Boolean(title), 'présent', title || 'absent');
      addCheck(checks, 'og:title longueur', textLength(title) <= expect.titleMax, `<= ${expect.titleMax}`, `${textLength(title)}`);
    }
    if (expect.descriptionMax) {
      const description = first(parsed.meta, 'og:description');
      addCheck(checks, 'og:description présent', Boolean(description), 'présent', description || 'absent');
      addCheck(
        checks,
        'og:description longueur',
        textLength(description) <= expect.descriptionMax,
        `<= ${expect.descriptionMax}`,
        `${textLength(description)}`,
      );
    }
    if (expect.noDuplicateMeta) {
      const dupes = metaDupes(parsed.meta);
      addCheck(checks, 'balises uniques', dupes.length === 0, 'aucun doublon', dupes.join(', ') || 'aucun');
    }
    if (expectedCanonical) {
      const ogUrl = first(parsed.meta, 'og:url');
      const canonical = parsed.canonical;
      addCheck(checks, 'canonical', canonical === expectedCanonical, expectedCanonical, canonical || 'absent');
      addCheck(checks, 'og:url', ogUrl === expectedCanonical, expectedCanonical, ogUrl || 'absent');
      addCheck(checks, 'canonical sans ?v=', !canonical.includes('?v=') && !ogUrl.includes('?v='), 'sans ?v=', `${canonical} | ${ogUrl}`);
    }
  }

  return checks;
}

function makeTargets(caseDef, env) {
  const slug = encodeURIComponent(caseDef.slug);
  const language = caseDef.language || 'fr';
  const targets = [];
  if (env.base) {
    targets.push({ kind: 'front-root', url: `${env.base}/e/${slug}` });
    targets.push({ kind: 'front-locale', url: `${env.base}/${language}/e/${slug}` });
    targets.push({ kind: 'front-versioned', url: `${env.base}/${language}/e/${slug}?v=1` });
  }
  if (env.renderBase) {
    targets.push({ kind: 'api', url: `${env.renderBase}/api/share/e/${slug}` });
  }
  return targets;
}

function expectedCanonical(caseDef, env) {
  if (!env.base) return '';
  if (caseDef.canonical) return caseDef.canonical;
  return `${env.base}/${caseDef.language || 'fr'}/e/${caseDef.slug}`;
}

function selected(map, filter) {
  if (!filter || filter === true) return Object.entries(map);
  const wanted = String(filter)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return Object.entries(map).filter(([key]) => wanted.includes(key));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = args.mode === 'target' ? 'target' : 'current';
  const casesPath = path.resolve(process.cwd(), String(args.cases || DEFAULT_CASES));
  const fixture = JSON.parse(await fs.readFile(casesPath, 'utf8'));
  const env = {
    base: String(args.base || fixture.base || '').replace(/\/+$/, ''),
    renderBase: String(args['render-base'] || fixture.renderBase || '').replace(/\/+$/, ''),
    timeoutMs: Number(args.timeout || fixture.timeoutMs || DEFAULT_TIMEOUT),
    delayMs: Number(args.delay || fixture.delayMs || DEFAULT_DELAY),
  };
  const userAgents = selected(fixture.userAgents || {}, args.ua);
  if (!userAgents.length) throw new Error('Aucun User-Agent sélectionné');
  const caseFilter = args.case && args.case !== true ? String(args.case).split(',').map((item) => item.trim()) : null;
  const cases = (fixture.cases || []).filter((caseDef) => caseDef.enabled !== false).filter((caseDef) => !caseFilter || caseFilter.includes(caseDef.id));
  if (!cases.length) throw new Error('Aucun cas sélectionné');

  const report = {
    generatedAt: new Date().toISOString(),
    mode,
    env,
    cases: [],
    summary: { samples: 0, checks: 0, failures: 0 },
  };
  const failures = [];
  const consoleRows = [];

  for (const caseDef of cases) {
    const caseReport = { id: caseDef.id, slug: caseDef.slug, kind: caseDef.kind, mode, samples: [] };
    const targets = makeTargets(caseDef, env);
    const canonical = expectedCanonical(caseDef, env);

    for (const [uaName, userAgent] of userAgents) {
      for (const target of targets) {
        process.stdout.write(`[${caseDef.id}/${uaName}/${target.kind}] ...`);
        const sample = await fetchWithChain(target.url, userAgent, env.timeoutMs);
        await sleep(env.delayMs);
        let warm = null;
        if (target.kind !== 'api') {
          warm = await fetchWithChain(target.url, userAgent, env.timeoutMs);
          await sleep(env.delayMs);
        }
        const parsed = parseHtml(sample.body, sample.finalUrl);
        const imageUrl = resolveUrl(first(parsed.meta, 'og:image'), sample.finalUrl);
        const image = imageUrl ? await inspectImage(imageUrl, userAgent, env.timeoutMs) : null;
        if (image) await sleep(env.delayMs);
        const checks = evaluate({ caseDef, mode, kind: target.kind, sample, warm, image, parsed, expectedCanonical: canonical });
        const sampleReport = {
          ua: uaName,
          userAgent,
          target: target.kind,
          url: target.url,
          status: sample.status,
          redirects: sample.redirects,
          elapsedMs: Math.round(sample.elapsedMs),
          warmElapsedMs: warm ? Math.round(warm.elapsedMs) : null,
          warmHeaders: warm
            ? {
                'cache-control': warm.headers['cache-control'],
                'x-vercel-cache': warm.headers['x-vercel-cache'],
                age: warm.headers.age,
              }
            : null,
          headers: {
            'content-type': sample.headers['content-type'],
            'cache-control': sample.headers['cache-control'],
            'x-vercel-cache': sample.headers['x-vercel-cache'],
            'cf-cache-status': sample.headers['cf-cache-status'],
            'x-render-origin-server': sample.headers['x-render-origin-server'],
            'x-robots-tag': sample.headers['x-robots-tag'],
          },
          chain: sample.chain.map((hop) => ({ url: hop.url, status: hop.status, location: hop.location, elapsedMs: Math.round(hop.elapsedMs) })),
          htmlLength: sample.body.length,
          meta: parsed.meta,
          canonical: parsed.canonical,
          titleTag: parsed.titleTag,
          image: image
            ? {
                url: image.url,
                status: image.status,
                bytes: image.bytes,
                metadata: image.metadata,
                contentType: image.headers?.['content-type'],
                error: image.error,
              }
            : null,
          checks,
        };
        caseReport.samples.push(sampleReport);
        const sampleFailures = checks.filter((check) => !check.ok);
        report.summary.samples += 1;
        report.summary.checks += checks.length;
        report.summary.failures += sampleFailures.length;
        if (sampleFailures.length) {
          for (const failure of sampleFailures) {
            failures.push({
              case: caseDef.id,
              ua: uaName,
              target: target.kind,
              url: target.url,
              name: failure.name,
              expected: failure.expected,
              actual: failure.actual,
            });
          }
        }
        consoleRows.push({
          case: caseDef.id,
          ua: uaName,
          target: target.kind,
          status: sample.status,
          redirects: sample.redirects,
          elapsedMs: Math.round(sample.elapsedMs),
          warmMs: warm ? Math.round(warm.elapsedMs) : '',
          image: image?.metadata ? `${image.metadata.format} ${image.metadata.width}x${image.metadata.height} ${image.bytes}o` : 'aucune',
          failures: sampleFailures.length,
        });
        process.stdout.write(
          ` ${sample.status} ${Math.round(sample.elapsedMs)}ms/${warm ? Math.round(warm.elapsedMs) : '-'}ms redir=${sample.redirects} img=${image?.metadata ? `${image.metadata.width}x${image.metadata.height}` : 'non'} ${sampleFailures.length ? `ECHEC(${sampleFailures.length})` : 'OK'}\n`,
        );
      }
    }
    report.cases.push(caseReport);
  }

  report.failures = failures;
  const outPath = path.resolve(process.cwd(), String(args.out || `reports/social-preview-${mode}.json`));
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`);

  console.log('');
  console.log(`Rapport : ${outPath}`);
  console.log(`Mode : ${mode} | échantillons : ${report.summary.samples} | contrôles : ${report.summary.checks} | échecs : ${report.summary.failures}`);
  if (failures.length) {
    console.log('');
    console.log('Échecs :');
    for (const failure of failures) {
      console.log(`- ${failure.case}/${failure.ua}/${failure.target} :: ${failure.name} attendu=${failure.expected} obtenu=${failure.actual}`);
    }
  }
  if (mode === 'current' && failures.length) process.exitCode = 2;
  if (mode === 'target' && failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
