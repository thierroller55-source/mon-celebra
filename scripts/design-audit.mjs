#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from '../node_modules/playwright/index.mjs';

const BASE_URL = process.env.BASE_URL || 'https://mon-celebra.vercel.app';
const BROWSERS = (process.env.BROWSERS || 'chromium')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const OUT_DIR = path.resolve(process.env.OUT_DIR || 'reports/design-audit');
const WAIT = Number(process.env.WAIT || 350);
const SHOTS = process.env.SHOTS === '1';
const ONLY_ROUTE = process.env.ONLY_ROUTE || '';
const ONLY_VIEWPORT = process.env.ONLY_VIEWPORT || '';
const REPORT_ONLY = process.env.REPORT_ONLY === '1';

const VIEWPORTS = [
  { name: '280x653', width: 280, height: 653 },
  { name: '320x568', width: 320, height: 568 },
  { name: '360x740', width: 360, height: 740 },
  { name: '375x667', width: 375, height: 667 },
  { name: '390x844', width: 390, height: 844 },
  { name: '414x896', width: 414, height: 896 },
  { name: '430x932', width: 430, height: 932 },
  { name: '480x854', width: 480, height: 854 },
  { name: '600x960', width: 600, height: 960 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '820x1180', width: 820, height: 1180 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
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
  settings: { rsvpEnabled: true, guestbookEnabled: true, countdownEnabled: true, galleryEnabled: true },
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

const ROUTES = [
  { name: 'home', path: '/fr', role: 'guest' },
  { name: 'categories', path: '/fr/categories', role: 'guest' },
  { name: 'tarifs', path: '/fr/tarifs', role: 'guest' },
  { name: 'connexion', path: '/fr/connexion', role: 'guest' },
  { name: 'inscription', path: '/fr/inscription', role: 'guest' },
  { name: 'mot-de-passe-oublie', path: '/fr/mot-de-passe-oublie', role: 'guest' },
  { name: 'reinitialiser-mot-de-passe', path: '/fr/reinitialiser-mot-de-passe/token-test', role: 'guest' },
  { name: 'verifier-email', path: '/fr/verifier-email/token-test', role: 'guest' },
  { name: 'verifier-mon-email', path: '/fr/verifier-mon-email', role: 'guest' },
  { name: 'template-detail', path: '/fr/modeles/tpl1', role: 'guest' },
  { name: 'event-public', path: '/fr/e/mariage-awa-moussa', role: 'guest' },
  { name: 'event-public-code', path: '/fr/e/mariage-awa-moussa?code=TEST', role: 'guest' },
  { name: '404', path: '/fr/cette-page-nexiste-pas', role: 'guest' },
  { name: 'dashboard', path: '/fr/dashboard', role: 'user' },
  { name: 'dashboard-creer', path: '/fr/dashboard/creer', role: 'user' },
  { name: 'dashboard-creer-categorie', path: '/fr/dashboard/creer/mariage?template=tpl1', role: 'user' },
  { name: 'dashboard-event-manage', path: '/fr/dashboard/evenements/ev1', role: 'user' },
  { name: 'dashboard-event-edit', path: '/fr/dashboard/evenements/ev1/editer', role: 'user' },
  { name: 'dashboard-event-preview', path: '/fr/dashboard/evenements/ev1/apercu', role: 'user' },
  { name: 'dashboard-compte', path: '/fr/dashboard/compte', role: 'user' },
  { name: 'admin-home', path: '/fr/admin', role: 'admin' },
  { name: 'admin-inscription', path: '/fr/admin/inscription', role: 'admin' },
  { name: 'admin-users', path: '/fr/admin/utilisateurs', role: 'admin' },
  { name: 'admin-events', path: '/fr/admin/evenements', role: 'admin' },
  { name: 'admin-reports', path: '/fr/admin/signalements', role: 'admin' },
  { name: 'admin-categories', path: '/fr/admin/categories', role: 'admin' },
  { name: 'admin-templates', path: '/fr/admin/templates', role: 'admin' },
  { name: 'admin-plans', path: '/fr/admin/plans', role: 'admin' },
];

function json(data, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify(data) };
}

async function mockApi(page, role) {
  const user = role === 'admin' ? ADMIN : role === 'user' ? USER : null;
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^\/api/, '');
    const method = req.method();

    if (p === '/auth/refresh') {
      if (!user) return route.fulfill(json({ success: false, message: 'Non autorisé' }, 401));
      return route.fulfill(json({ success: true, data: { user, accessToken: 't' } }));
    }
    if (p === '/auth/me' || p === '/users/me') {
      if (!user) return route.fulfill(json({ success: false }, 401));
      return route.fulfill(json({ success: true, data: { user } }));
    }
    if (['/auth/login', '/auth/signup', '/auth/register', '/auth/forgot-password', '/auth/reset-password/token-test', '/auth/verify-email', '/auth/resend-verification'].includes(p)) {
      return route.fulfill(json({ success: true, data: { user: USER, accessToken: 't' } }));
    }
    if (p === '/auth/oauth/providers') {
      return route.fulfill(json({ success: true, data: { google: true } }));
    }
    if (p === '/categories') return route.fulfill(json({ success: true, data: { categories: CATEGORIES } }));
    if (p.startsWith('/categories/')) return route.fulfill(json({ success: true, data: { category: CATEGORIES[0] } }));
    if (p === '/templates') {
      return route.fulfill(json({ success: true, data: { templates: [TEMPLATE, { ...TEMPLATE, _id: 'tpl2', name: 'Nuit de luxe', isPremium: true, componentKey: 'mariage-luxury' }] } }));
    }
    if (p.startsWith('/templates/')) return route.fulfill(json({ success: true, data: { template: TEMPLATE } }));
    if (p === '/public/events/mariage-awa-moussa') return route.fulfill(json({ success: true, data: { event: EVENT } }));
    if (p.startsWith('/public/events/') && p.endsWith('/rsvp/me')) return route.fulfill(json({ success: true, data: { rsvp: null } }));
    if (p.startsWith('/public/events/')) return route.fulfill(json({ success: false, message: 'Événement introuvable' }, 404));
    if (p === '/events' && method === 'GET') return route.fulfill(json({ success: true, data: { events: [EVENT, DRAFT_EVENT] } }));
    if (p.match(/^\/events\/[^/]+$/) && method === 'GET') return route.fulfill(json({ success: true, data: { event: EVENT } }));
    if (p.match(/^\/events\/[^/]+\/rsvps?$/)) return route.fulfill(json({ success: true, data: { rsvps: [], stats: { yes: 12, maybe: 3, no: 1 } } }));
    if (p.match(/^\/events\/[^/]+\/guestbook$/)) return route.fulfill(json({ success: true, data: { messages: [] } }));
    if (p.match(/^\/events\/[^/]+\/share-check$/)) return route.fulfill(json({ success: true, data: { ok: true, checks: [], redirects: [] } }));
    if (p === '/notifications/unread-count') return route.fulfill(json({ success: true, data: { count: 2 } }));
    if (p === '/notifications') {
      return route.fulfill(json({ success: true, data: { notifications: [
        { _id: 'n1', title: 'Nouveau RSVP', message: 'Awa a confirmé sa présence à votre événement.', read: false, link: '/fr/dashboard/evenements/ev1' },
        { _id: 'n2', title: "Message livre d'or", message: 'Un nouveau message vous attend.', read: false, link: '/fr/dashboard/evenements/ev1' },
      ] } }));
    }
    if (p.startsWith('/admin/stats')) {
      return route.fulfill(json({ success: true, data: { stats: { users: 10, events: 20, published: 12, eventsByCategory: CATEGORIES.map((c, i) => ({ name: c.name, count: 6 - i })) } } }));
    }
    if (p.startsWith('/admin/users')) {
      return route.fulfill(json({ success: true, data: { users: [USER, ADMIN], pagination: { page: 1, pages: 1, total: 2 } } }));
    }
    if (p.startsWith('/admin/events')) {
      return route.fulfill(json({ success: true, data: { events: [EVENT, DRAFT_EVENT], pagination: { page: 1, pages: 1, total: 2 } } }));
    }
    if (p.startsWith('/admin/reports')) return route.fulfill(json({ success: true, data: { reports: [] } }));
    if (p.startsWith('/admin/categories')) return route.fulfill(json({ success: true, data: { categories: CATEGORIES } }));
    if (p.startsWith('/admin/templates')) return route.fulfill(json({ success: true, data: { templates: [TEMPLATE] } }));
    if (p === '/admin/plans/requests') return route.fulfill(json({ success: true, data: { requests: [] } }));
    if (p === '/admin/plans/audits') return route.fulfill(json({ success: true, data: { audits: [] } }));
    if (p.startsWith('/admin/plans')) return route.fulfill(json({ success: true, data: { requests: [], audits: [] } }));
    return route.fulfill(json({ success: true, data: {} }));
  });
}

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
      if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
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
        const cls = typeof cur.className === 'string' ? cur.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
        if (cls) part += `.${cls}`;
        parts.unshift(part);
        cur = cur.parentElement;
        depth += 1;
      }
      return parts.join(' > ');
    };
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { l: +r.left.toFixed(1), r: +r.right.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    };
    const summary = (el) => {
      const s = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        className: typeof el.className === 'string' ? el.className.trim().slice(0, 180) || undefined : undefined,
        text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 100) || undefined,
        rect: rectOf(el),
        path: pathFor(el),
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        color: s.color,
        backgroundColor: s.backgroundColor,
      };
    };
    const parseColor = (value) => {
      const s = String(value || '').trim();
      const m = s.match(/^rgba?\(([^)]+)\)$/i);
      if (!m) return null;
      const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      if (parts.length < 3) return null;
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 && Number.isFinite(parts[3]) ? parts[3] : 1 };
    };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const opacityOf = (el) => {
      let value = 1;
      let cur = el;
      while (cur && cur instanceof Element) {
        const o = parseFloat(getComputedStyle(cur).opacity);
        if (Number.isFinite(o)) value *= o;
        cur = cur.parentElement;
      }
      return value;
    };
    const backgroundOf = (el) => {
      const layers = [];
      let unknown = false;
      let cur = el;
      while (cur && cur instanceof Element) {
        const s = getComputedStyle(cur);
        if (s.backgroundImage && s.backgroundImage !== 'none') unknown = true;
        const c = parseColor(s.backgroundColor);
        if (c && c.a > 0) layers.push(c);
        cur = cur.parentElement;
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i -= 1) bg = blend(layers[i], bg);
      return { color: bg, unknown };
    };
    const luminance = (c) => {
      const f = (v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
      const la = luminance(a);
      const lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const rgba = (c) => `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Number(c.a.toFixed(2))})`;
    const directText = (el) => Array.from(el.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent || '')
      .join(' ')
      .trim();

    const offenders = [];
    const seenOffenders = new Set();
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      const overRight = r.right - vw;
      const overLeft = -r.left;
      const over = Math.max(overRight, overLeft);
      if (over <= 2 || r.width <= 0 || r.height <= 0) continue;
      const key = pathFor(el) + '|' + Math.round(r.right) + '|' + Math.round(r.left);
      if (seenOffenders.has(key)) continue;
      seenOffenders.add(key);
      const childOffends = Array.from(el.children).some((c) => {
        if (!isVisible(c)) return false;
        const cr = c.getBoundingClientRect();
        return cr.right - vw > 2 || -cr.left > 2;
      });
      if (!childOffends || el === body || el === doc) {
        offenders.push({ ...summary(el), overflowX: getComputedStyle(el).overflowX, position: getComputedStyle(el).position, overRight: +overRight.toFixed(1), overLeft: +overLeft.toFixed(1) });
      }
    }
    offenders.sort((a, b) => Math.max(b.overRight, b.overLeft) - Math.max(a.overRight, a.overLeft));

    const smallTargets = [];
    const seenTargets = new Set();
    const tapSelectors = 'a[href],button,input:not([type="hidden"]),select,textarea,[role="button"],[tabindex]:not([tabindex="-1"])';
    for (const el of Array.from(document.querySelectorAll(tapSelectors))) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.bottom < -100 || r.top > vh * 4) continue;
      if (r.width >= 44 && r.height >= 44) continue;
      const item = { ...summary(el), widthPx: +r.width.toFixed(1), heightPx: +r.height.toFixed(1) };
      const key = item.path + '|' + item.widthPx + '|' + item.heightPx + '|' + (item.text || '');
      if (seenTargets.has(key)) continue;
      seenTargets.add(key);
      smallTargets.push(item);
    }

    const textElements = [];
    for (const el of Array.from(document.querySelectorAll('p,span,a,li,button,label,h1,h2,h3,h4,h5,h6,td,th,dt,dd,blockquote,figcaption,div,strong,em,small'))) {
      if (!isVisible(el) || el.closest('[aria-hidden="true"]')) continue;
      if (!directText(el)) continue;
      const s = getComputedStyle(el);
      const fs = parseFloat(s.fontSize);
      if (!Number.isFinite(fs)) continue;
      const bg = backgroundOf(el);
      const fgRaw = parseColor(s.color) || { r: 0, g: 0, b: 0, a: 1 };
      const op = opacityOf(el);
      const fg = blend({ ...fgRaw, a: Math.min(1, fgRaw.a * op) }, bg.color);
      const contrast = ratio(fg, bg.color);
      const weight = parseInt(s.fontWeight, 10) || 400;
      const large = fs >= 24 || (fs >= 18.66 && weight >= 700);
      const threshold = large ? 3 : 4.5;
      const item = {
        ...summary(el),
        fontSizePx: +fs.toFixed(1),
        fontWeight: weight,
        opacity: +op.toFixed(2),
        contrast: +contrast.toFixed(2),
        threshold,
        foreground: rgba(fg),
        background: rgba(bg.color),
        confidence: bg.unknown ? 'low' : 'high',
      };
      textElements.push(item);
    }

    const smallTexts = [];
    const seenSmallTexts = new Set();
    for (const item of textElements) {
      if (item.fontSizePx >= 14) continue;
      const key = item.path + '|' + item.fontSizePx + '|' + (item.text || '');
      if (seenSmallTexts.has(key)) continue;
      seenSmallTexts.add(key);
      smallTexts.push(item);
    }

    const contrastIssues = [];
    const seenContrast = new Set();
    for (const item of textElements) {
      if (item.contrast >= item.threshold) continue;
      const key = item.path + '|' + item.foreground + '|' + item.background + '|' + item.contrast;
      if (seenContrast.has(key)) continue;
      seenContrast.add(key);
      contrastIssues.push(item);
    }

    const lowOpacityTexts = [];
    const seenOpacity = new Set();
    for (const item of textElements) {
      if (item.opacity >= 0.7) continue;
      const key = item.path + '|' + item.opacity;
      if (seenOpacity.has(key)) continue;
      seenOpacity.add(key);
      lowOpacityTexts.push(item);
    }

    return {
      url: location.href,
      viewport: { width: vw, height: vh },
      scrollWidth,
      clientWidth,
      hOverflow: +hOverflow.toFixed(1),
      hasHOverflow: hOverflow > 2,
      offenders: offenders.slice(0, 12),
      smallTargets: smallTargets.slice(0, 25),
      smallTexts: smallTexts.slice(0, 20),
      contrastIssues: contrastIssues.slice(0, 25),
      lowOpacityTexts: lowOpacityTexts.slice(0, 20),
    };
  });
}

async function runBrowser(browserName, routes, viewports) {
  const launcher = browserName === 'webkit' ? webkit : chromium;
  const browser = await launcher.launch({ headless: true });
  const results = [];

  for (const route of routes) {
    for (const theme of THEMES) {
      const context = await browser.newContext({
        viewport: { width: viewports[0].width, height: viewports[0].height },
        locale: 'fr-FR',
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      await context.addInitScript((t) => {
        try { localStorage.setItem('celebra-theme', t); } catch {}
        try { localStorage.setItem('i18nextLng', 'fr'); } catch {}
      }, theme);
      const page = await context.newPage();
      await mockApi(page, route.role);
      const consoleErrors = [];
      page.on('pageerror', (e) => consoleErrors.push(String(e.message || e)));
      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        let navError = null;
        try {
          await page.goto(BASE_URL + route.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.waitForTimeout(WAIT);
        } catch (e) {
          navError = String(e.message || e).slice(0, 200);
        }
        let data = null;
        try {
          data = await measure(page);
        } catch (e) {
          navError = navError || String(e.message || e).slice(0, 200);
        }
        let interaction = {};
        try {
          if (route.name === 'dashboard') {
            const bell = page.getByRole('button', { name: /notification/i }).first();
            if (await bell.count()) {
              await bell.click({ timeout: 2000 }).catch(() => {});
              await page.waitForTimeout(150);
              data = (await measure(page)) || data;
              interaction.notificationsOpened = true;
            }
          }
          if (route.name === 'event-public') {
            const directions = page.getByRole('button', { name: /itinéraire|direction/i }).first();
            if (await directions.count()) {
              await directions.click({ timeout: 2000 }).catch(() => {});
              await page.waitForTimeout(150);
              data = (await measure(page)) || data;
              interaction.directionsOpened = true;
            }
          }
        } catch (e) {
          interaction.error = String(e.message || e).slice(0, 160);
        }
        if (SHOTS) {
          const shotDir = path.join(OUT_DIR, 'screenshots', browserName, route.name);
          await fs.mkdir(shotDir, { recursive: true });
          await page.screenshot({ path: path.join(shotDir, `${theme}__${vp.name}.png`), fullPage: false }).catch(() => {});
        }
        results.push({
          browser: browserName,
          route: route.name,
          path: route.path,
          role: route.role,
          theme,
          viewport: vp,
          navError,
          consoleErrors: consoleErrors.filter((m) => !/favicon|third-party|Failed to load resource/i.test(m)).slice(0, 5),
          ...data,
          interaction,
        });
      }
      await context.close();
    }
    console.log(`[${browserName}] ${route.name}`);
  }
  await browser.close();
  return results;
}

function buildIssues(results) {
  const issues = [];
  for (const r of results) {
    const base = { browser: r.browser, route: r.route, path: r.path, theme: r.theme, viewport: r.viewport.name, width: r.viewport.width };
    if (r.navError) issues.push({ ...base, type: 'nav-error', severity: 'P1', detail: r.navError });
    if (r.hasHOverflow) {
      for (const off of (r.offenders || []).slice(0, 5)) {
        issues.push({ ...base, type: 'horizontal-overflow', severity: r.viewport.width <= 430 ? 'P0' : 'P1', selector: off.path, className: off.className || '', text: off.text || '', detail: `droite=${off.overRight}px gauche=${off.overLeft}px`, overRight: off.overRight, overLeft: off.overLeft, widthPx: off.rect?.w });
      }
    }
    for (const t of (r.smallTargets || [])) {
      issues.push({ ...base, type: 'small-target', severity: t.heightPx < 32 || t.widthPx < 32 ? 'P1' : 'P2', selector: t.path, className: t.className || '', text: t.text || '', detail: `${t.widthPx}x${t.heightPx}px` });
    }
    for (const t of (r.smallTexts || [])) {
      issues.push({ ...base, type: 'small-text', severity: t.fontSizePx < 12 ? 'P1' : 'P2', selector: t.path, className: t.className || '', text: t.text || '', detail: `${t.fontSizePx}px` });
    }
    for (const c of (r.contrastIssues || [])) {
      issues.push({ ...base, type: 'contrast-fail', severity: c.confidence === 'high' ? 'P1' : 'P2', selector: c.path, className: c.className || '', text: c.text || '', detail: `${c.foreground} sur ${c.background} = ${c.contrast}:1 (requis ${c.threshold}:1)`, confidence: c.confidence });
    }
    for (const c of (r.lowOpacityTexts || [])) {
      issues.push({ ...base, type: 'low-text-opacity', severity: 'P2', selector: c.path, className: c.className || '', text: c.text || '', detail: `opacity=${c.opacity}` });
    }
  }
  return issues;
}

function aggregate(results) {
  const byKey = new Map();
  for (const r of results) {
    const key = [r.type, r.route, r.selector, r.className, r.theme, r.detail].join('|');
    const cur = byKey.get(key) || { ...r, widths: new Set(), browsers: new Set(), count: 0, worstOver: 0 };
    cur.widths.add(r.width);
    cur.browsers.add(r.browser);
    cur.count += 1;
    cur.worstOver = Math.max(cur.worstOver, r.overRight || 0, r.overLeft || 0);
    if (r.severity === 'P0' || (cur.severity !== 'P0' && r.severity === 'P1')) cur.severity = r.severity;
    byKey.set(key, cur);
  }
  return Array.from(byKey.values())
    .map((v) => ({ ...v, widths: Array.from(v.widths).sort((a, b) => a - b), browsers: Array.from(v.browsers).sort() }))
    .sort((a, b) => a.severity.localeCompare(b.severity) || a.type.localeCompare(b.type) || a.route.localeCompare(b.route) || b.count - a.count);
}

function toMarkdown(agg, totalCases, browsers) {
  const lines = [];
  lines.push('# Audit design - Étape 0');
  lines.push('');
  lines.push(`- Base: ${BASE_URL}`);
  lines.push(`- Navigateurs mesurés: ${browsers.join(', ')}`);
  lines.push(`- Cas: ${totalCases}`);
  lines.push(`- Largeurs: ${VIEWPORTS.map((v) => v.width).join(', ')}`);
  lines.push(`- Thèmes: ${THEMES.join(', ')}`);
  lines.push('');
  lines.push('| Sévérité | Type | Route | Thème | Largeurs | Occurrences | Sélecteur | Détail |');
  lines.push('|---|---|---|---|---|---:|---|---|');
  for (const i of agg.slice(0, 250)) {
    const widths = i.widths.length > 6 ? `${i.widths[0]}..${i.widths[i.widths.length - 1]}px (${i.widths.length})` : i.widths.map((w) => `${w}px`).join(', ');
    lines.push(`| ${i.severity} | ${i.type} | ${i.route} | ${i.theme} | ${widths} | ${i.count} | \`${String(i.selector || '').replace(/\|/g, '/')}\` ${i.className ? `<br>\`${String(i.className).slice(0, 100)}\`` : ''} | ${String(i.detail || '').replace(/\|/g, '/')} ${i.text ? `<br>${String(i.text).slice(0, 70)}` : ''} |`);
  }
  return lines.join('\n');
}

async function writeReports(all) {
  const issues = buildIssues(all);
  const agg = aggregate(issues);
  const browsers = Array.from(new Set(all.map((r) => r.browser))).sort();
  await fs.writeFile(path.join(OUT_DIR, 'issues-aggregated.json'), JSON.stringify(agg, null, 2));
  await fs.writeFile(path.join(OUT_DIR, 'audit-report.md'), toMarkdown(agg, all.length, browsers));
  const counts = Object.fromEntries(['horizontal-overflow', 'small-target', 'small-text', 'contrast-fail', 'low-text-opacity', 'nav-error'].map((type) => [type, agg.filter((i) => i.type === type).length]));
  console.log(`CASES=${all.length}`);
  console.log(JSON.stringify(counts));
  console.log(`REPORT=${path.join(OUT_DIR, 'audit-report.md')}`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  if (REPORT_ONLY) {
    const all = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'raw-all.json'), 'utf8'));
    await writeReports(all);
    return;
  }
  const routes = ONLY_ROUTE ? ROUTES.filter((r) => ONLY_ROUTE.split(',').includes(r.name)) : ROUTES;
  const viewports = ONLY_VIEWPORT ? VIEWPORTS.filter((v) => ONLY_VIEWPORT.split(',').includes(v.name)) : VIEWPORTS;
  const all = [];
  for (const b of BROWSERS) {
    console.log(`== ${b} ==`);
    try {
      const res = await runBrowser(b, routes, viewports);
      all.push(...res);
      await fs.writeFile(path.join(OUT_DIR, `raw-${b}.json`), JSON.stringify(res, null, 2));
    } catch (e) {
      console.error(`${b} failed:`, e.message);
      await fs.writeFile(path.join(OUT_DIR, `raw-${b}-error.txt`), String(e.stack || e));
    }
  }
  await fs.writeFile(path.join(OUT_DIR, 'raw-all.json'), JSON.stringify(all, null, 2));
  await writeReports(all);
}

main().catch((e) => { console.error(e); process.exit(1); });
