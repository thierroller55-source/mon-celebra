#!/usr/bin/env node
/**
 * Audit responsive (Étape 0) - Mon Celebra
 * Mesure les débordements horizontaux, cibles tactiles trop petites, petits textes
 * et recouvrements sur les routes clés, en WebKit + Chromium.
 *
 * Usage:
 *   node scripts/responsive-audit.mjs
 *   BASE_URL=http://localhost:5199 BROWSERS=chromium,webkit node scripts/responsive-audit.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from '../node_modules/playwright/index.mjs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5199';
const BROWSERS = (process.env.BROWSERS || 'chromium,webkit')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const OUT_DIR = path.resolve('reports/responsive-audit');

const VIEWPORTS = [
  { name: '280x653-fold', width: 280, height: 653 },
  { name: '320x568-se', width: 320, height: 568 },
  { name: '360x740-android', width: 360, height: 740 },
  { name: '375x667-iphone8', width: 375, height: 667 },
  { name: '390x844-iphone14', width: 390, height: 844 },
  { name: '414x896-iphone11', width: 414, height: 896 },
  { name: '430x932-iphone16pm', width: 430, height: 932 },
  { name: '480x854-large-phone', width: 480, height: 854 },
  { name: '600x960-small-tablet', width: 600, height: 960 },
  { name: '768x1024-ipad-portrait', width: 768, height: 1024 },
  { name: '820x1180-ipad-air', width: 820, height: 1180 },
  { name: '1024x768-ipad-landscape', width: 1024, height: 768 },
  { name: '1280x800-laptop', width: 1280, height: 800 },
  { name: '1366x768-laptop', width: 1366, height: 768 },
  { name: '1440x900-desktop', width: 1440, height: 900 },
  { name: '1920x1080-fhd', width: 1920, height: 1080 },
  { name: '2560x1440-qhd', width: 2560, height: 1440 },
  // landscape phones
  { name: '667x375-landscape', width: 667, height: 375 },
  { name: '844x390-landscape', width: 844, height: 390 },
];

const THEMES = ['light', 'dark'];

const USER = {
  _id: 'u1',
  name: 'Awa Diop',
  firstName: 'Awa',
  lastName: 'Diop',
  email: 'awa@example.com',
  role: 'client',
  emailVerified: true,
  plan: 'free',
  phone: '+221770000000',
};
const ADMIN = { ...USER, _id: 'admin1', role: 'admin', plan: 'pro', name: 'Admin Celebra' };

const CATEGORIES = [
  { slug: 'mariage', name: 'Mariage', emoji: '💍' },
  { slug: 'anniversaire', name: 'Anniversaire', emoji: '🎂' },
  { slug: 'bapteme', name: 'Baptême', emoji: '🕊️' },
  { slug: 'graduation', name: 'Graduation', emoji: '🎓' },
];
const TEMPLATE = {
  _id: 'tpl1',
  name: 'Élégance dorée',
  categorySlug: 'mariage',
  componentKey: 'mariage-elegant',
  thumbnail: null,
  isPremium: false,
  layout: { primaryColor: '#B08D57', secondaryColor: '#1F2937' },
};
const EVENT = {
  _id: 'ev1',
  slug: 'mariage-awa-moussa',
  title: 'Mariage de Awa & Moussa',
  tagline: 'Un jour inoubliable',
  description: 'Nous serions heureux de vous compter parmi nous pour célébrer notre union.',
  category: 'mariage',
  date: '2026-09-20T00:00:00.000Z',
  startTime: '15:00',
  status: 'published',
  language: 'fr',
  visibility: 'public',
  templateId: { _id: 'tpl1', componentKey: 'mariage-elegant' },
  design: { primaryColor: '#B08D57', secondaryColor: '#1F2937' },
  settings: { rsvpEnabled: true, guestbookEnabled: true, countdownEnabled: true },
  location: { label: 'Cérémonie', name: 'Salle des fêtes', address: 'Dakar, Sénégal', latitude: 14.6928, longitude: -17.4467 },
  locations: [],
  program: [
    { time: '15:00', title: 'Accueil des invités', description: 'Bienvenue' },
    { time: '16:00', title: 'Cérémonie', description: 'Échange des vœux' },
  ],
  gallery: [],
  guestbook: [],
  stats: { rsvpYes: 12, rsvpMaybe: 3, rsvpNo: 1 },
  share: { version: 1 },
};
const DRAFT_EVENT = { ...EVENT, _id: 'ev2', slug: 'anniversaire-test', title: 'Anniversaire de Mariama', status: 'draft' };

function json(data, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify(data) };
}

async function mockApi(page, { role = 'guest' } = {}) {
  const user = role === 'admin' ? ADMIN : role === 'user' ? USER : null;
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^\/api/, '');
    const method = req.method();

    // auth
    if (p === '/auth/refresh') {
      if (!user) return route.fulfill(json({ success: false, message: 'Non autorisé' }, 401));
      return route.fulfill(json({ success: true, data: { user, accessToken: 't' } }));
    }
    if (p === '/auth/me') {
      if (!user) return route.fulfill(json({ success: false }, 401));
      return route.fulfill(json({ success: true, data: { user } }));
    }
    if (p === '/auth/login' || p === '/auth/signup' || p === '/auth/register') {
      return route.fulfill(json({ success: true, data: { user: USER, accessToken: 't' } }));
    }

    // public
    if (p === '/categories') return route.fulfill(json({ success: true, data: { categories: CATEGORIES } }));
    if (p.startsWith('/categories/')) return route.fulfill(json({ success: true, data: { category: CATEGORIES[0] } }));
    if (p === '/templates') return route.fulfill(json({ success: true, data: { templates: [TEMPLATE, { ...TEMPLATE, _id: 'tpl2', name: 'Nuit de luxe', isPremium: true, componentKey: 'mariage-luxury' }] } }));
    if (p.startsWith('/templates/')) return route.fulfill(json({ success: true, data: { template: TEMPLATE } }));
    if (p === '/public/events/mariage-awa-moussa') return route.fulfill(json({ success: true, data: { event: EVENT } }));
    if (p.startsWith('/public/events/') && p.endsWith('/rsvp/me')) return route.fulfill(json({ success: true, data: { rsvp: null } }));
    if (p.startsWith('/public/events/')) return route.fulfill(json({ success: false, message: 'Événement introuvable' }, 404));

    // dashboard
    if (p === '/events' && method === 'GET') return route.fulfill(json({ success: true, data: { events: [EVENT, DRAFT_EVENT] } }));
    if (p.match(/^\/events\/[^/]+$/) && method === 'GET') return route.fulfill(json({ success: true, data: { event: EVENT } }));
    if (p.match(/^\/events\/[^/]+\/rsvps$/)) return route.fulfill(json({ success: true, data: { rsvps: [], stats: { yes: 12, maybe: 3, no: 1 } } }));
    if (p.match(/^\/events\/[^/]+\/guestbook$/)) return route.fulfill(json({ success: true, data: { messages: [] } }));
    if (p.match(/^\/events\/[^/]+\/share-check$/)) return route.fulfill(json({ success: true, data: { ok: true, checks: [] } }));

    // notifications
    if (p === '/notifications/unread-count') return route.fulfill(json({ success: true, data: { count: 2 } }));
    if (p === '/notifications') return route.fulfill(json({ success: true, data: { notifications: [
      { _id: 'n1', title: 'Nouveau RSVP', message: 'Awa a confirmé sa présence à votre événement.', read: false, link: '/fr/dashboard/evenements/ev1' },
      { _id: 'n2', title: 'Message livre d\'or', message: 'Un nouveau message vous attend.', read: false, link: '/fr/dashboard/evenements/ev1' },
    ] } }));

    // admin
    if (p.startsWith('/admin/stats')) return route.fulfill(json({ success: true, data: { stats: { users: 10, events: 20, published: 12 } } }));
    if (p.startsWith('/admin/users')) return route.fulfill(json({ success: true, data: { users: [USER, ADMIN], total: 2 } }));
    if (p.startsWith('/admin/events')) return route.fulfill(json({ success: true, data: { events: [EVENT, DRAFT_EVENT], total: 2 } }));
    if (p.startsWith('/admin/reports')) return route.fulfill(json({ success: true, data: { reports: [] } }));
    if (p.startsWith('/admin/categories')) return route.fulfill(json({ success: true, data: { categories: CATEGORIES } }));
    if (p.startsWith('/admin/templates')) return route.fulfill(json({ success: true, data: { templates: [TEMPLATE] } }));
    if (p.startsWith('/admin/plans')) return route.fulfill(json({ success: true, data: { plans: [] } }));

    // default
    return route.fulfill(json({ success: true, data: {} }));
  });
}

const ROUTES = [
  { name: 'home', path: '/fr', role: 'guest' },
  { name: 'tarifs', path: '/fr/tarifs', role: 'guest' },
  { name: 'connexion', path: '/fr/connexion', role: 'guest' },
  { name: 'inscription', path: '/fr/inscription', role: 'guest' },
  { name: 'mot-de-passe-oublie', path: '/fr/mot-de-passe-oublie', role: 'guest' },
  { name: 'template-detail', path: '/fr/modeles/tpl1', role: 'guest' },
  { name: 'event-public', path: '/fr/e/mariage-awa-moussa', role: 'guest' },
  { name: 'event-public-code', path: '/fr/e/mariage-awa-moussa?code=TEST', role: 'guest' },
  { name: '404', path: '/fr/cette-page-nexiste-pas', role: 'guest' },
  { name: 'dashboard', path: '/fr/dashboard', role: 'user' },
  { name: 'dashboard-creer', path: '/fr/dashboard/creer', role: 'user' },
  { name: 'dashboard-creer-mariage', path: '/fr/dashboard/creer/mariage?template=tpl1', role: 'user' },
  { name: 'dashboard-event-manage', path: '/fr/dashboard/evenements/ev1', role: 'user' },
  { name: 'dashboard-event-edit', path: '/fr/dashboard/evenements/ev1/editer', role: 'user' },
  { name: 'dashboard-compte', path: '/fr/dashboard/compte', role: 'user' },
  { name: 'admin-home', path: '/fr/admin', role: 'admin' },
  { name: 'admin-users', path: '/fr/admin/utilisateurs', role: 'admin' },
  { name: 'admin-events', path: '/fr/admin/evenements', role: 'admin' },
  { name: 'admin-categories', path: '/fr/admin/categories', role: 'admin' },
];

async function measure(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    const body = document.body;
    const scrollWidth = Math.max(doc?.scrollWidth || 0, body?.scrollWidth || 0);
    const clientWidth = doc?.clientWidth || vw;
    const hOverflow = scrollWidth - clientWidth;

    const isVisible = (el) => {
      if (!el || !(el instanceof Element)) return false;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const pathFor = (el) => {
      if (!el || !(el instanceof Element)) return '';
      const parts = [];
      let cur = el;
      let depth = 0;
      while (cur && cur instanceof Element && depth < 4) {
        let part = cur.tagName.toLowerCase();
        if (cur.id) {
          part += `#${cur.id}`;
          parts.unshift(part);
          break;
        }
        const cls = (cur.className && typeof cur.className === 'string'
          ? cur.className.trim().split(/\s+/).slice(0, 3).join('.')
          : '');
        if (cls) part += `.${cls}`;
        parts.unshift(part);
        cur = cur.parentElement;
        depth++;
      }
      return parts.join(' > ');
    };

    const styleSummary = (el) => {
      const s = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        className: (typeof el.className === 'string' ? el.className.trim() : '') || undefined,
        text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80) || undefined,
        rect: (() => { const r = el.getBoundingClientRect(); return { l: +r.left.toFixed(1), r: +r.right.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; })(),
        display: s.display,
        position: s.position,
        overflowX: s.overflowX,
        whiteSpace: s.whiteSpace,
        width: s.width,
        minWidth: s.minWidth,
        maxWidth: s.maxWidth,
        fontSize: s.fontSize,
        padding: s.padding,
        path: pathFor(el),
      };
    };

    const offenders = [];
    const seen = new Set();
    const all = Array.from(document.querySelectorAll('body *'));
    for (const el of all) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      // ignore elements fully offscreen to the left/right intentionally? no, flag them.
      const overRight = r.right - vw;
      const overLeft = -r.left;
      const overflow = Math.max(overRight, overLeft);
      if (overflow > 2 && r.width > 0 && r.height > 0) {
        // skip if ancestor already recorded with same overflow cause (approx)
        const key = pathFor(el) + '|' + Math.round(r.right) + '|' + Math.round(r.left);
        if (seen.has(key)) continue;
        seen.add(key);
        // prefer the smallest offending element (closest to cause)
        const childOffends = Array.from(el.children).some((c) => {
          if (!isVisible(c)) return false;
          const cr = c.getBoundingClientRect();
          return cr.right - vw > 2 || -cr.left > 2;
        });
        // record leaf-most offenders and also big containers
        if (!childOffends || el === document.body || el === document.documentElement) {
          offenders.push({ ...styleSummary(el), overRight: +overRight.toFixed(1), overLeft: +overLeft.toFixed(1) });
        }
      }
    }
    // also include top-level offenders for context (body/html)
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const overRight = r.right - vw;
      const overLeft = -r.left;
      if (overRight > 2 || overLeft > 2) {
        const key = 'root|' + el.tagName;
        if (!seen.has(key)) {
          seen.add(key);
          offenders.push({ ...styleSummary(el), overRight: +overRight.toFixed(1), overLeft: +overLeft.toFixed(1), root: true });
        }
      }
    }
    offenders.sort((a, b) => Math.max(b.overRight, b.overLeft) - Math.max(a.overRight, a.overLeft));

    // small tap targets (touch-sized viewports)
    const tapSelectors = 'a[href],button,input:not([type="hidden"]),select,textarea,[role="button"],[tabindex]:not([tabindex="-1"])';
    const smallTargets = [];
    for (const el of Array.from(document.querySelectorAll(tapSelectors))) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      // skip elements outside viewport vertically far away? keep; they are still issues
      if (r.bottom < 0 || r.top > vh * 3) continue; // only near viewport/first screens
      const w = r.width;
      const h = r.height;
      if (w < 44 || h < 44) {
        // ignore tiny decorative/icon inside a bigger clickable parent? no - target itself matters
        smallTargets.push({ ...styleSummary(el), widthPx: +w.toFixed(1), heightPx: +h.toFixed(1) });
      }
    }
    // dedupe by path+size
    const uniqTargets = [];
    const seenT = new Set();
    for (const t of smallTargets) {
      const k = t.path + '|' + t.widthPx + '|' + t.heightPx;
      if (seenT.has(k)) continue;
      seenT.add(k);
      uniqTargets.push(t);
    }

    // small text on mobile
    const smallTexts = [];
    const seenText = new Set();
    if (vw <= 480) {
      for (const el of Array.from(document.querySelectorAll('p,span,a,li,button,label,h1,h2,h3,h4,h5,h6,td,th,div'))) {
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh * 2) continue;
        const txt = (el.innerText || '').trim();
        if (!txt || txt.length < 2) continue;
        // only leaf-ish text nodes containers
        const childWithText = Array.from(el.children).some(c => (c.innerText || '').trim().length > 2);
        if (childWithText && el.tagName.toLowerCase() === 'div') continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs > 0 && fs < 14) {
          const key = t.pathFor ? '' : pathFor(el) + '|' + fs;
          if (seenText.has(key)) continue;
          seenText.add(key);
          smallTexts.push({ ...styleSummary(el), fontSizePx: +fs.toFixed(1) });
        }
      }
    }

    // fixed/sticky overlays coverage
    const overlays = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      if (!isVisible(el)) continue;
      const s = getComputedStyle(el);
      if (!['fixed', 'sticky'].includes(s.position)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 20) continue;
      overlays.push({ ...styleSummary(el), position: s.position, zIndex: s.zIndex });
    }

    // images overflowing their container
    const badImages = [];
    for (const el of Array.from(document.querySelectorAll('img,video,canvas,iframe,svg'))) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right - vw > 2 || -r.left > 2) {
        badImages.push(styleSummary(el));
      }
    }

    return {
      url: location.href,
      viewport: { width: vw, height: vh },
      scrollWidth,
      clientWidth,
      hOverflow: +hOverflow.toFixed(1),
      hasHOverflow: hOverflow > 2,
      offenders: offenders.slice(0, 12),
      smallTargets: uniqTargets.slice(0, 20),
      smallTexts: smallTexts.slice(0, 15),
      overlays: overlays.slice(0, 10),
      badImages: badImages.slice(0, 10),
    };
  });
}

function slugify(s) {
  return String(s).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
}

async function ensureDir(p) { await fs.mkdir(p, { recursive: true }); }

async function runBrowser(browserName) {
  const launcher = browserName === 'webkit' ? webkit : chromium;
  const browser = await launcher.launch({ headless: true });
  const results = [];

  for (const route of ROUTES) {
    for (const theme of THEMES) {
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          locale: 'fr-FR',
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        await context.addInitScript((t) => {
          try { localStorage.setItem('celebra-theme', t); } catch {}
          try { localStorage.setItem('i18nextLng', 'fr'); } catch {}
        }, theme);

        const page = await context.newPage();
        await mockApi(page, { role: route.role });

        const consoleErrors = [];
        page.on('pageerror', (e) => consoleErrors.push(String(e.message || e)));
        page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

        let navError = null;
        try {
          await page.goto(BASE_URL + route.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.waitForTimeout(800); // let layout settle
        } catch (e) {
          navError = String(e.message || e).slice(0, 200);
        }

        let data = null;
        try {
          data = await measure(page);
        } catch (e) {
          navError = navError || String(e.message || e).slice(0, 200);
        }

        // interaction checks for specific pages
        let interaction = {};
        try {
          if (route.name === 'home') {
            // open nothing special, but check template cards exist
            interaction.templateLinks = await page.locator('a[href*="/modeles/"]').count();
          }
          if (route.name === 'dashboard') {
            // try opening notifications
            const bell = page.getByRole('button', { name: /notification/i }).first();
            if (await bell.count()) {
              await bell.click({ timeout: 2000 }).catch(() => {});
              await page.waitForTimeout(300);
              interaction.notifOpen = true;
              const after = await measure(page);
              data = after || data;
            }
          }
        } catch {}

        const shotName = `${browserName}__${route.name}__${theme}__${vp.name}.png`;
        const shotDir = path.join(OUT_DIR, 'screenshots', browserName, route.name);
        await ensureDir(shotDir);
        const shotPath = path.join(shotDir, `${theme}__${vp.name}.png`);
        try {
          await page.screenshot({ path: shotPath, fullPage: false });
        } catch {}

        results.push({
          browser: browserName,
          route: route.name,
          path: route.path,
          role: route.role,
          theme,
          viewport: vp,
          navError,
          consoleErrors: consoleErrors.filter((m) => !/favicon|third-party|Failed to load resource/i.test(m)).slice(0, 5),
          screenshot: path.relative(OUT_DIR, shotPath),
          ...data,
          interaction,
        });

        await context.close();
      }
    }
    console.log(`[${browserName}] done route ${route.name}`);
  }

  await browser.close();
  return results;
}

function buildSummary(results) {
  const issues = [];
  for (const r of results) {
    const base = { browser: r.browser, route: r.route, path: r.path, theme: r.theme, viewport: r.viewport.name, width: r.viewport.width };
    if (r.navError) {
      issues.push({ ...base, type: 'nav-error', severity: 'P1', detail: r.navError });
    }
    if (r.hasHOverflow) {
      for (const off of (r.offenders || []).slice(0, 5)) {
        issues.push({
          ...base,
          type: 'horizontal-overflow',
          severity: r.viewport.width <= 430 ? 'P0' : 'P1',
          overRight: off.overRight,
          overLeft: off.overLeft,
          selector: off.path,
          className: off.className || '',
          text: off.text || '',
          width: off.rect?.w,
          overflowX: off.overflowX,
          position: off.position,
        });
      }
    }
    for (const t of (r.smallTargets || [])) {
      issues.push({
        ...base,
        type: 'small-target',
        severity: (t.heightPx < 32 || t.widthPx < 32) ? 'P1' : 'P2',
        selector: t.path,
        className: t.className || '',
        text: t.text || '',
        targetW: t.widthPx,
        targetH: t.heightPx,
      });
    }
    for (const t of (r.smallTexts || [])) {
      issues.push({
        ...base,
        type: 'small-text',
        severity: t.fontSizePx < 12 ? 'P1' : 'P2',
        selector: t.path,
        className: t.className || '',
        text: t.text || '',
        fontSizePx: t.fontSizePx,
      });
    }
  }
  return issues;
}

function aggregate(results) {
  const byKey = new Map();
  for (const r of results) {
    const key = `${r.type}|${r.route}|${r.selector}|${r.className}|${r.theme}`;
    const cur = byKey.get(key) || { ...r, widths: new Set(), browsers: new Set(), count: 0, minWidth: r.width, maxWidth: r.width, worstOver: 0 };
    cur.widths.add(r.width);
    cur.browsers.add(r.browser);
    cur.count++;
    cur.minWidth = Math.min(cur.minWidth, r.width);
    cur.maxWidth = Math.max(cur.maxWidth, r.width);
    cur.worstOver = Math.max(cur.worstOver, r.overRight || 0, r.overLeft || 0);
    if ((r.severity === 'P0') || (cur.severity !== 'P0' && r.severity === 'P1')) cur.severity = r.severity;
    byKey.set(key, cur);
  }
  return Array.from(byKey.values()).map((v) => ({ ...v, widths: Array.from(v.widths).sort((a,b)=>a-b), browsers: Array.from(v.browsers).sort() }))
    .sort((a,b) => (a.severity + a.type + a.route).localeCompare(b.severity + b.type + b.route) || b.worstOver - a.worstOver);
}

function toMarkdown(agg) {
  const lines = [];
  lines.push('# Audit responsive - Étape 0 (mesuré)');
  lines.push('');
  lines.push(`- Base: ${BASE_URL}`);
  lines.push(`- Navigateurs: ${BROWSERS.join(', ')}`);
  lines.push(`- Viewports: ${VIEWPORTS.map(v=>v.width+'x'+v.height).join(', ')}`);
  lines.push(`- Thèmes: ${THEMES.join(', ')}`);
  lines.push('');
  lines.push('## Synthèse (agrégée)');
  lines.push('');
  lines.push('| Sévérité | Type | Route | Largeurs | Navigateurs | Sélecteur / indice | Détail mesuré | Cause racine probable | Correctif proposé |');
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (const i of agg.slice(0, 120)) {
    const widths = i.widths.length > 6 ? `${i.minWidth}..${i.maxWidth}px (${i.widths.length} cas)` : i.widths.map(w=>w+'px').join(', ');
    const detail = i.type === 'horizontal-overflow'
      ? `dépassement droite=${i.worstOver}px, width=${i.width || ''}`
      : i.type === 'small-target'
      ? `cible ${i.targetW}x${i.targetH}px`
      : i.type === 'small-text'
      ? `font-size ${i.fontSizePx}px`
      : (i.detail || '').slice(0, 120);
    const cause = guessCause(i);
    const fix = guessFix(i);
    lines.push(`| ${i.severity} | ${i.type} | ${i.route} | ${widths} | ${i.browsers.join(',')} | \`${(i.selector||'').replace(/\|/g,'/')}\` ${i.className ? `<br>classes: \`${i.className.slice(0,120)}\`` : ''} ${i.text ? `<br>texte: ${i.text.slice(0,60)}` : ''} | ${detail} | ${cause} | ${fix} |`);
  }
  return lines.join('\n');
}

function guessCause(i) {
  const cls = (i.className || '') + ' ' + (i.selector || '');
  if (i.type === 'horizontal-overflow') {
    if (/whitespace-nowrap/.test(cls)) return 'Texte/libellé en `whitespace-nowrap` dans un conteneur trop étroit.';
    if (/flex/.test(cls) && /gap-/.test(cls)) return 'Rangée flex sans retour à la ligne (`flex-wrap`) / enfants sans `min-w-0`.';
    if (/grid-cols-\d/.test(cls)) return 'Grille multi-colonnes forcée sur petit écran.';
    if (/w-\[/.test(cls) || /min-w-\[/.test(cls)) return 'Largeur/min-width fixe trop grande pour le viewport.';
    if (/max-w-/.test(cls) && /mx-auto/.test(cls)) return 'Conteneur avec padding + largeur contrainte provoquant dépassement (à confirmer).';
    if (/table/.test(cls)) return 'Tableau non scrollable/empilé sur mobile.';
    if (/fixed/.test(cls) || /absolute/.test(cls)) return 'Élément positionné (fixed/absolute) dimensionné au viewport/contenu sans contrainte.';
    return 'Élément plus large que le viewport (largeur fixe, contenu non cassable, ou flex/grid sans contrainte).';
  }
  if (i.type === 'small-target') return 'Zone tactile < 44x44px (padding/hauteur insuffisant).';
  if (i.type === 'small-text') return 'Taille de police < 14px sur mobile.';
  return '';
}

function guessFix(i) {
  const cls = (i.className || '') + ' ' + (i.selector || '');
  if (i.type === 'horizontal-overflow') {
    if (/whitespace-nowrap/.test(cls)) return 'Autoriser le retour à la ligne (`whitespace-normal`) ou tronquer avec `truncate` + `min-w-0` selon le contexte; sur nav, passer en icône+libellé masqué sur petit écran.';
    if (/flex/.test(cls)) return 'Ajouter `flex-wrap`, `min-w-0` sur enfants, et/ou passer en colonne sur mobile (`flex-col sm:flex-row`).';
    if (/grid-cols-\d/.test(cls)) return 'Passer en `grid-cols-1` par défaut puis colonnes aux breakpoints (`sm/md/lg`).';
    if (/table/.test(cls)) return 'Envelopper dans `overflow-x-auto` + `max-w-full` ou transformer en cartes empilées sous `md`.';
    return 'Remplacer largeur fixe par `w-full max-w-full`, ajouter `min-w-0`, `overflow-wrap:anywhere`; corriger la cause, pas masquer.';
  }
  if (i.type === 'small-target') return 'Mettre `min-h-11 min-w-11` / padding suffisant; garder le libellé accessible (`sr-only`) si icône seule.';
  if (i.type === 'small-text') return 'Passer à `text-sm` (14px) minimum sur mobile ou utiliser taille fluide; préférer `rem`.';
  return '';
}

async function main() {
  await ensureDir(OUT_DIR);
  const all = [];
  for (const b of BROWSERS) {
    console.log(`== Browser: ${b} ==`);
    try {
      const res = await runBrowser(b);
      all.push(...res);
      await fs.writeFile(path.join(OUT_DIR, `raw-${b}.json`), JSON.stringify(res, null, 2));
    } catch (e) {
      console.error(`Browser ${b} failed:`, e.message);
      await fs.writeFile(path.join(OUT_DIR, `raw-${b}-error.txt`), String(e.stack || e));
    }
  }
  await fs.writeFile(path.join(OUT_DIR, 'raw-all.json'), JSON.stringify(all, null, 2));
  const issues = buildSummary(all);
  const agg = aggregate(issues);
  await fs.writeFile(path.join(OUT_DIR, 'issues-aggregated.json'), JSON.stringify(agg, null, 2));
  const md = toMarkdown(agg);
  await fs.writeFile(path.join(OUT_DIR, 'audit-report.md'), md);

  // short console summary
  const overflow = agg.filter(i=>i.type==='horizontal-overflow');
  const targets = agg.filter(i=>i.type==='small-target');
  const texts = agg.filter(i=>i.type==='small-text');
  console.log(`RESULTS routes=${ROUTES.length} viewports=${VIEWPORTS.length} themes=${THEMES.length} browsers=${BROWSERS.length}`);
  console.log(`overflow issues: ${overflow.length}, small targets: ${targets.length}, small texts: ${texts.length}`);
  console.log(`report: ${path.join(OUT_DIR, 'audit-report.md')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
