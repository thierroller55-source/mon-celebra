import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import { devices, test as base, expect } from '@playwright/test';

/**
 * Audit multi-appareils + PWA de la fonctionnalite Album, autonome :
 * demarre l'API locale + le build frontend sur MongoDB en memoire.
 *
 *   npm run build
 *   PLAYWRIGHT_WEBKIT=1 npx playwright test tests/e2e/albums-devices-pwa.spec.js
 *
 * Couvre les profils iPhone / Android / iPad / desktop (WebKit + Chromium),
 * tous les boutons, l'absence de defilement horizontal, les telechargements
 * invites et la PWA (manifeste, service worker, hors ligne, noindex).
 */
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'frontend/dist');
const hasBuild = existsSync(path.join(DIST, 'index.html'));

// Posee AVANT l'import des modules backend pour eviter de lire le .env (Atlas).
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/moncelebra-albums-devices-e2e';

let backend = null;

async function loadBackend() {
  if (!backend) {
    const mongo = await import('../../backend/test/helpers/mongo.js');
    const { seedCatalog } = await import('../../backend/test/helpers/seed.js');
    const { default: app } = await import('../../backend/src/app.js');
    const { User } = await import('../../backend/src/models/User.js');
    const { Album } = await import('../../backend/src/models/Album.js');
    const { createAlbum, addPhotos } = await import('../../backend/src/services/album.service.js');
    backend = { mongo, seedCatalog, app, User, Album, createAlbum, addPhotos };
  }
  return backend;
}

async function png(color) {
  return sharp({
    create: { width: 40, height: 40, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

async function imageFiles(count) {
  const colors = [
    { r: 190, g: 150, b: 90 },
    { r: 60, g: 120, b: 190 },
    { r: 50, g: 180, b: 80 },
  ];
  return Promise.all(
    Array.from({ length: count }, async (_, index) => ({
      name: `photo-${index + 1}.png`,
      mimeType: 'image/png',
      buffer: await png(colors[index % colors.length]),
    })),
  );
}

const test = base.extend({
  /** Serveur local partage par tous les appareils de la suite. */
  albumBase: [
    async ({}, use) => {
      test.skip(!hasBuild, 'Build frontend requis : npm run build');
      const { mongo, seedCatalog, app, User, Album, createAlbum, addPhotos } = await loadBackend();
      await mongo.connectTestDB();
      await seedCatalog();

      const email = `album-devices-${Date.now()}@test.moncelebra.local`;
      const { default: bcrypt } = await import('bcryptjs');
      await User.create({
        firstName: 'Awa',
        lastName: 'Diop',
        email,
        passwordHash: await bcrypt.hash('Str0ng!Pass', 10),
        emailVerified: true,
      });
      const user = await User.findOne({ email });
      const created = await createAlbum(user._id, {
        name: 'Mariage multi-appareils',
        description: 'Vérification complète',
      });
      const album = await Album.findById(created._id);
      const files = await imageFiles(3);
      await addPhotos(
        album,
        files.map(({ buffer, name }) => ({ buffer, originalname: name })),
      );

      const server = express();
      server.use(express.static(DIST));
      server.get(/^(?!\/(?:api|uploads)(?:\/|$)).*/, (_req, res) =>
        res.sendFile(path.join(DIST, 'index.html')),
      );
      server.use(app);

      const listener = await new Promise((resolve) => {
        const s = server.listen(0, '127.0.0.1', () => resolve(s));
      });
      const base = `http://127.0.0.1:${listener.address().port}`;
      await use({ base, slug: album.slug, albumId: String(album._id), email });
      await new Promise((resolve) => listener.close(resolve));
      await mongo.disconnectTestDB();
      await mongo.stopMongo();
    },
    { scope: 'worker' },
  ],
});

test.describe.configure({ mode: 'serial' });

/** WebKit WPE headless ne tick pas rAF sur les onglets secondaires :
 *  les controles de stabilite/scroll de Playwright bloquent. On declenche
 *  un clic DOM natif sous WebKit ; Chromium garde un vrai clic souris. */
async function click(locator) {
  if (test.info().project.name === 'webkit') {
    await expect(locator).toBeVisible();
    return locator.evaluate((el) => el.click());
  }
  return locator.click();
}

const PROFILES = [
  { name: 'iPhone 13 (Safari/WebKit)', device: devices['iPhone 13'], browser: 'webkit' },
  { name: 'iPhone SE (Safari/WebKit)', device: devices['iPhone SE'], browser: 'webkit' },
  { name: 'iPad gen 7 (Safari/WebKit)', device: devices['iPad (gen 7)'], browser: 'webkit' },
  { name: 'Pixel 7 (Android/Chromium)', device: devices['Pixel 7'], browser: 'chromium' },
  { name: 'Galaxy S8 (Android/Chromium)', device: devices['Galaxy S8'], browser: 'chromium' },
  { name: 'Desktop 1280 (Chromium)', width: 1280, height: 800, browser: 'chromium' },
  { name: 'Desktop 1920 (Chromium)', width: 1920, height: 1080, browser: 'chromium' },
];

/** Verifie qu'aucun element interactif visible ne deborde horizontalement. */
async function auditLayout(page, label) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const overflow = document.documentElement.scrollWidth - vw;
    const offenders = [];
    for (const el of document.querySelectorAll('button, a, input, select, textarea')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      // Tiroirs mobiles fermes : volontairement hors ecran et inertes.
      if (el.closest('[inert], [aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < -2 || r.right > vw + 2) {
        offenders.push({
          tag: el.tagName,
          label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 60),
          left: Math.round(r.left),
          right: Math.round(r.right),
        });
      }
    }
    return { overflow, offenders, vw };
  });
  expect(report.overflow, `${label} : defilement horizontal (${report.overflow}px)`).toBeLessThanOrEqual(2);
  expect(report.offenders, `${label} : elements hors ecran ${JSON.stringify(report.offenders)}`).toEqual([]);
}

async function loginOwner(page, base, email) {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  const res = await page.evaluate(async ({ email }) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Str0ng!Pass' }),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok) localStorage.setItem('celebra_session', '1');
    return response.status;
  }, { email });
  expect(res, 'connexion proprietaire').toBe(200);
}

for (const profile of PROFILES) {
  test(`${profile.name} : galerie invité, boutons, telechargements, dashboard et PWA`, async ({
    browser,
    browserName,
    albumBase,
  }) => {
    test.skip(
      browserName !== profile.browser,
      `Profil ${profile.name} execute sur ${profile.browser}`,
    );
    const { base, slug, albumId, email } = albumBase;
    const contextOptions = profile.device
      ? (() => {
          const { defaultBrowserType, isMobile, ...rest } = profile.device;
          return browserName === 'chromium' ? { ...profile.device } : rest;
        })()
      : { viewport: { width: profile.width, height: profile.height } };
    const context = await browser.newContext(contextOptions);

    try {
      // --- Invite : page publique ---
      const pub = await context.newPage();
      const downloads = [];
      pub.on('download', (download) => downloads.push(download.suggestedFilename()));
      await pub.goto(`${base}/album/${slug}`, { waitUntil: 'networkidle' });
      await expect(pub.getByRole('heading', { name: 'Mariage multi-appareils' })).toBeVisible();
      await expect(pub.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      await auditLayout(pub, `${profile.name} /album/:slug`);

      // Tous les boutons de partage et de telechargement
      for (const name of [
        'Copier le lien',
        'WhatsApp',
        'Tout sélectionner',
        'Télécharger tout l’album (ZIP)',
        'Télécharger la sélection (0)',
        'Sélectionner la photo 1',
        'Télécharger la photo 1',
        'Agrandir la photo 1',
      ]) {
        await expect(pub.getByRole('button', { name }).or(pub.getByRole('link', { name })).first()).toBeVisible();
      }

      // Selection simple + telechargement ZIP
      await click(pub.getByRole('button', { name: 'Sélectionner la photo 1' }));
      await expect(pub.getByRole('button', { name: 'Télécharger la sélection (1)' })).toBeEnabled();
      const one = pub.waitForEvent('download');
      await click(pub.getByRole('button', { name: 'Télécharger la sélection (1)' }));
      expect((await one).suggestedFilename()).toMatch(/\.zip$/);

      // Tout selectionner + telechargement de tout l'album
      await click(pub.getByRole('button', { name: 'Tout sélectionner' }));
      await expect(pub.getByRole('button', { name: 'Télécharger la sélection (3)' })).toBeEnabled();
      const all = pub.waitForEvent('download');
      await click(pub.getByRole('button', { name: 'Télécharger tout l’album (ZIP)' }));
      expect((await all).suggestedFilename()).toMatch(/\.zip$/);
      expect(downloads.length).toBeGreaterThanOrEqual(2);

      // Plein ecran + navigation
      await click(pub.getByRole('button', { name: 'Agrandir la photo 1' }));
      await expect(pub.getByRole('dialog', { name: 'Aperçu grand format' })).toBeVisible();
      await pub.keyboard.press('ArrowRight');
      await expect(pub.getByText('2 / 3')).toBeVisible();
      await pub.keyboard.press('Escape');
      await expect(pub.getByRole('dialog', { name: 'Aperçu grand format' })).toBeHidden();
      await auditLayout(pub, `${profile.name} /album/:slug après interactions`);

      // --- Proprietaire : dashboard + gestion ---
      await loginOwner(pub, base, email);
      await pub.goto(`${base}/dashboard/albums`, { waitUntil: 'networkidle' });
      await expect(pub.getByRole('heading', { name: 'Mes albums photo' })).toBeVisible();
      await expect(pub.getByText('3/30 photos')).toBeVisible();
      await auditLayout(pub, `${profile.name} /dashboard/albums`);

      await pub.goto(`${base}/dashboard/albums/${albumId}`, { waitUntil: 'networkidle' });
      await expect(pub.getByRole('heading', { name: 'Mariage multi-appareils' })).toBeVisible();
      for (const name of [
        'Copier le lien',
        'WhatsApp',
        'Télécharger le QR code',
        'Importer des photos',
        'Enregistrer',
      ]) {
        await expect(pub.getByRole('button', { name }).or(pub.getByRole('link', { name })).first()).toBeVisible();
      }
      await expect(pub.locator('img[alt="QR code de l’album Mariage multi-appareils"]')).toBeVisible();
      await auditLayout(pub, `${profile.name} /dashboard/albums/:id`);

      // --- PWA : manifeste + service worker ( Verification commune ) ---
      if (profile.name === 'Pixel 7 (Android/Chromium)') {
        const manifestRes = await pub.request.get(`${base}/manifest.webmanifest`);
        expect(manifestRes.status()).toBe(200);
        const manifest = await manifestRes.json();
        expect(manifest.name).toBe('Mon Celebra');
        expect(manifest.display).toBe('standalone');
        expect(manifest.start_url).toBe('/?source=pwa');
        expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true);
        expect(manifest.icons.some((i) => i.sizes === '512x512')).toBe(true);
        expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
        for (const icon of manifest.icons) {
          expect((await pub.request.get(`${base}${icon.src}`)).status()).toBe(200);
        }

        const robots = await (await pub.request.get(`${base}/robots.txt`)).text();
        expect(robots).toMatch(/Disallow: \/album\//);

        const swRes = await pub.request.get(`${base}/sw.js`);
        expect(swRes.status()).toBe(200);
        const swCode = await swRes.text();
        expect(swCode).toMatch(/celebra-shell-[a-f0-9]{12}/);

        const sw = await pub.evaluate(async () => {
          const reg = await navigator.serviceWorker.ready;
          await new Promise((r) => (reg.active ? r() : navigator.serviceWorker.addEventListener('statechange', r, { once: true })));
          const keys = await caches.keys();
          const urls = [];
          for (const key of keys) {
            const cache = await caches.open(key);
            urls.push(...(await cache.keys()).map((req) => new URL(req.url).pathname));
          }
          return { state: reg.active?.state, scope: reg.scope, urls };
        });
        expect(sw.state).toBe('activated');
        expect(sw.urls).toContain('/index.html');
        expect(sw.urls).toContain('/manifest.webmanifest');
        expect(sw.urls).toContain('/robots.txt');
        expect(sw.urls.some((u) => u.startsWith('/api/') || u.startsWith('/uploads/') || u.startsWith('/album/'))).toBe(false);

        // Mode hors ligne : coquille disponible, aucune photo priveecachee
        await context.setOffline(true);
        await pub.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
        await expect(pub.locator('img[alt*="Mon Celebra"]').first()).toBeVisible();
        await pub.goto(`${base}/album/${slug}`, { waitUntil: 'domcontentloaded' });
        await expect(pub.getByText('Album indisponible')).toBeVisible();
        await expect(pub.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
        await context.setOffline(false);
      }
    } finally {
      await context.close();
    }
  });
}
