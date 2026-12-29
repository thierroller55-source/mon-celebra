import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import { test as base, expect } from '@playwright/test';

/**
 * Test general de la fonctionnalite Album photo, autonome : demarre une copie
 * locale de l'API + du build frontend sur une base MongoDB en memoire.
 * Aucun identifiant de demo ni serveur deploye n'est necessaire.
 *
 * Lancer depuis la racine apres `npm run build` :
 *   npx playwright test tests/e2e/albums.spec.js
 */
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'frontend/dist');
const hasBuild = existsSync(path.join(DIST, 'index.html'));

// Ces variables doivent etre posees AVANT l'import des modules backend :
// sinon src/config/env.js lit le .env (MongoDB Atlas reel).
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/moncelebra-albums-e2e';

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

const test = base.extend({
  albumBase: [
    async ({}, use) => {
      test.skip(!hasBuild, 'Build frontend requis : npm run build');
      const { mongo, seedCatalog, app } = await loadBackend();
      await mongo.connectTestDB();
      await seedCatalog();

      const server = express();
      // Le SPA fallback passe avant l'API pour que "/" serve l'application,
      // tandis que /api et /uploads restent geres par le backend.
      server.use(express.static(DIST));
      server.get(/^(?!\/(?:api|uploads)(?:\/|$)).*/, (_req, res) =>
        res.sendFile(path.join(DIST, 'index.html')),
      );
      server.use(app);

      const listener = await new Promise((resolve) => {
        const s = server.listen(0, '127.0.0.1', () => resolve(s));
      });
      await use(`http://127.0.0.1:${listener.address().port}`);
      await new Promise((resolve) => listener.close(resolve));
      await mongo.disconnectTestDB();
      await mongo.stopMongo();
    },
    { scope: 'worker' },
  ],
});

/** WebKit WPE headless ne tick pas rAF sur les onglets secondaires :
 *  la verification de stabilite et le scroll de Playwright bloquent. Sous
 *  WebKit on declenche donc un click DOM natif ; Chromium garde un vrai click
 *  souris avec toute la verification d'actionnabilite. */
async function click(locator, options = {}) {
  if (test.info().project.name === 'webkit' && !options.force) {
    await expect(locator).toBeVisible();
    return locator.evaluate((el) => el.click());
  }
  return locator.click(options);
}

async function fill(locator, value) {
  if (test.info().project.name === 'webkit') {
    await expect(locator).toBeVisible();
    return locator.evaluate((el, v) => {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }
  return locator.fill(value);
}

async function setChecked(locator, checked) {
  if (test.info().project.name === 'webkit') {
    await expect(locator).toBeVisible();
    return locator.evaluate((el, v) => {
      if (el.checked !== v) el.click();
    }, checked);
  }
  return checked ? locator.check() : locator.uncheck();
}

test.describe.configure({ mode: 'serial' });

let seq = 0;
const uniqueEmail = () => `album-e2e-${Date.now()}-${++seq}@test.moncelebra.local`;

async function png(color = { r: 190, g: 150, b: 90 }) {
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

/** Inscrit un compte verifie dans le navigateur et retourne l'utilisateur Mongo. */
async function signup(page, base, { email, firstName = 'Awa', lastName = 'Diop', role = 'user' }) {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  const res = await page.evaluate(
    async ({ email, firstName, lastName }) => {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, password: 'Str0ng!Pass' }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) localStorage.setItem('celebra_session', '1');
      return { status: response.status, body };
    },
    { email, firstName, lastName },
  );
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const { User } = await loadBackend();
  await User.updateOne({ email }, { $set: { emailVerified: true, role } });
  return User.findOne({ email });
}

test('creation, import multiple, couverture, partage et galerie publique', async ({
  page,
  browser,
  albumBase,
}) => {
  await page.addInitScript(() => {
    window.__albumShareCalls = [];
    window.__clipboard = '';
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.__clipboard = text;
        },
        readText: async () => window.__clipboard,
      },
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', {
      value: async (data) => {
        window.__albumShareCalls.push(data);
      },
      configurable: true,
    });
  });

  await signup(page, albumBase, { email: uniqueEmail() });
  await page.goto(`${albumBase}/dashboard/albums`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Mes albums photo' })).toBeVisible();
  await expect(page.getByText('Votre limite par album')).toBeVisible();
  await expect(page.getByText(/30 photos par album/)).toBeVisible();

  // Creation depuis le dashboard
  await click(page.getByRole('button', { name: 'Créer un album' }).first());
  await fill(page.getByPlaceholder('Ex. Mariage de Awa et Ibrahima'), 'Mariage de Awa');
  await fill(page.getByLabel('Date de l’événement'), '2026-06-15');
  await fill(page.getByPlaceholder('Quelques mots sur cet album...'), 'Souvenirs inoubliables');
  await click(page.getByRole('button', { name: 'Créer l’album', exact: true }));
  await expect(page.getByRole('heading', { name: 'Mariage de Awa' })).toBeVisible();
  await expect(page.locator('article').first().getByText(/0\/30 photos/)).toBeVisible();

  // Gestion : import multiple, couverture, reorganisation, apercu
  await click(page.getByRole('link', { name: 'Gérer' }));
  await expect(page.getByRole('heading', { name: 'Ajouter des photos' })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(await imageFiles(3));
  await expect(page.getByRole('heading', { name: 'Photos de l’album (3)' })).toBeVisible();
  await expect(page.getByText(/3 \/ 30 utilisées · 27 restantes/)).toBeVisible();
  await expect(page.getByText('Couverture', { exact: true })).toHaveCount(1);

  await click(page.getByTitle('Définir comme couverture').nth(1));
  await expect(page.getByText('Photo de couverture mise à jour.')).toBeVisible();
  await click(page.getByTitle('Déplacer après').first());
  await expect(page.getByTitle('Agrandir').first()).toBeVisible();
  await click(page.getByTitle('Agrandir').first());
  await expect(page.getByRole('dialog', { name: 'Aperçu de la photo' })).toBeVisible();
  await click(page.getByRole('dialog', { name: 'Aperçu de la photo' }).getByRole('button', { name: 'Fermer' }));
  await expect(page.getByRole('dialog', { name: 'Aperçu de la photo' })).toBeHidden();

  // Partage : copier, WhatsApp, partage natif
  const share = page.getByRole('heading', { name: 'Partager l’album' }).locator('..');
  await click(share.getByRole('button', { name: 'Copier le lien' }));
  const publicLink = await page.evaluate(() => window.__clipboard);
  expect(publicLink).toMatch(/^https:\/\/mon-celebra\.vercel\.app\/album\//);
  const slug = publicLink.split('/album/')[1];
  expect(slug).toMatch(/^mariage-de-awa-[a-f0-9]{32}$/);
  await expect(share.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    new RegExp(encodeURIComponent(publicLink)),
  );
  await click(share.getByRole('button', { name: 'Partager', exact: true }));
  const calls = await page.evaluate(() => window.__albumShareCalls);
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toBe(publicLink);
  await expect(page.getByText('QR code de l’album')).toBeVisible();
  await expect(page.getByRole('img', { name: `QR code de l’album Mariage de Awa` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Télécharger le QR code' })).toBeVisible();

  // Page publique sans compte, sur mobile
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pub = await guest.newPage();
  await pub.goto(`${albumBase}/album/${slug}`, { waitUntil: 'networkidle' });
  await expect(pub.getByRole('heading', { name: 'Mariage de Awa' })).toBeVisible();
  await expect(pub.getByText('Souvenirs inoubliables')).toBeVisible();
  await expect(pub.locator('img[alt*="Mon Celebra"]').first()).toBeVisible();
  await expect(pub.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(pub.getByRole('button', { name: 'Agrandir la photo 1' })).toBeVisible();
  expect(await pub.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);

  const thumbSrc = await pub
    .getByRole('button', { name: 'Agrandir la photo 1' })
    .locator('img')
    .getAttribute('src');

  await click(pub.getByRole('button', { name: 'Agrandir la photo 1' }));
  await expect(pub.getByRole('dialog', { name: 'Aperçu grand format' })).toBeVisible();
  const hdSrc = await pub.getByRole('dialog', { name: 'Aperçu grand format' }).locator('img').getAttribute('src');
  expect(hdSrc).toBeTruthy();
  expect(hdSrc).not.toBe(thumbSrc, 'plein ecran en HD, grille en miniature');
  await pub.keyboard.press('ArrowRight');
  await expect(pub.getByText('2 / 3')).toBeVisible();
  await pub.keyboard.press('Escape');
  await expect(pub.getByRole('dialog', { name: 'Aperçu grand format' })).toBeHidden();

  // Tablette : aucun debordement horizontal
  await pub.setViewportSize({ width: 768, height: 1024 });
  expect(await pub.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
  await pub.setViewportSize({ width: 390, height: 844 });

  // Selection d'une photo, puis de toutes, et telechargement ZIP
  await click(pub.getByRole('button', { name: 'Sélectionner la photo 1' }));
  await expect(pub.getByRole('button', { name: 'Télécharger la sélection (1)' })).toBeEnabled();
  const singleZip = pub.waitForEvent('download');
  await click(pub.getByRole('button', { name: 'Télécharger la sélection (1)' }));
  expect((await singleZip).suggestedFilename()).toMatch(/\.zip$/);

  await click(pub.getByRole('button', { name: 'Tout sélectionner' }));
  await expect(pub.getByRole('button', { name: 'Télécharger la sélection (3)' })).toBeEnabled();
  const allZip = pub.waitForEvent('download');
  await click(pub.getByRole('button', { name: 'Télécharger tout l’album (ZIP)' }));
  expect((await allZip).suggestedFilename()).toMatch(/\.zip$/);

  await expect(pub.getByRole('link', { name: 'Télécharger la photo 1' })).toHaveAttribute(
    'href',
    /\/download/,
  );
  await guest.close();
});

test('protection par code, desactivation et suppression cote admin', async ({ page, browser, albumBase }) => {
  const user = await signup(page, albumBase, {
    email: uniqueEmail(),
    firstName: 'Aminata',
    lastName: 'Sow',
  });
  await page.goto(`${albumBase}/dashboard/albums`, { waitUntil: 'networkidle' });
  await click(page.getByRole('button', { name: 'Créer un album' }).first());
  await fill(page.getByPlaceholder('Ex. Mariage de Awa et Ibrahima'), 'Album privé');
  await setChecked(page.getByLabel('Protéger l’album par un code d’accès'), true);
  await fill(page.getByPlaceholder('Code (4 caractères minimum)'), '2468');
  await click(page.getByRole('button', { name: 'Créer l’album', exact: true }));
  await expect(page.getByRole('heading', { name: 'Album privé' })).toBeVisible();

  await click(page.getByRole('link', { name: 'Gérer' }));
  await page.locator('input[type="file"]').setInputFiles(await imageFiles(1));
  await expect(page.getByRole('heading', { name: 'Photos de l’album (1)' })).toBeVisible();
  const href = await page.getByRole('link', { name: 'Voir la page publique' }).getAttribute('href');
  const slug = href.split('/album/')[1];

  const guest = await browser.newContext();
  const pub = await guest.newPage();
  await pub.goto(`${albumBase}/album/${slug}`, { waitUntil: 'networkidle' });
  await expect(pub.getByRole('heading', { name: 'Album protégé' })).toBeVisible();
  await fill(pub.getByPlaceholder('Code d’accès'), '0000');
  await click(pub.getByRole('button', { name: 'Accéder à l’album' }));
  await expect(pub.getByRole('heading', { name: 'Album protégé' })).toBeVisible();
  await fill(pub.getByPlaceholder('Code d’accès'), '2468');
  await click(pub.getByRole('button', { name: 'Accéder à l’album' }));
  await expect(pub.getByRole('heading', { name: 'Album privé' })).toBeVisible();
  await expect(pub.getByRole('button', { name: 'Agrandir la photo 1' })).toBeVisible();
  await expect(pub.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  // Le proprietaire desactive le lien a tout moment, puis le reactivate
  await setChecked(page.getByLabel('Album actif (accessible par le lien public)'), false);
  await click(page.getByRole('button', { name: 'Enregistrer' }));
  await expect(page.getByText('Le lien est désactivé : les invités ne peuvent plus y accéder.')).toBeVisible();
  await pub.reload({ waitUntil: 'networkidle' });
  await expect(pub.getByText('Album indisponible')).toBeVisible();
  await expect(pub.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await setChecked(page.getByLabel('Album actif (accessible par le lien public)'), true);
  await click(page.getByRole('button', { name: 'Enregistrer' }));

  // Back-office : recherche, proprietaire, forfait, desactivation, suppression
  const adminPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  adminPage.on('dialog', (dialog) => dialog.accept());
  await signup(adminPage, albumBase, {
    email: uniqueEmail(),
    firstName: 'Admin',
    lastName: 'Celebra',
    role: 'admin',
  });
  await adminPage.goto(`${albumBase}/admin/albums`, { waitUntil: 'networkidle' });
  await expect(adminPage.getByRole('heading', { name: 'Albums photo' })).toBeVisible();
  await fill(adminPage.getByPlaceholder('Rechercher un album, un propriétaire...'), 'Album privé');
  await click(adminPage.getByRole('button', { name: 'Rechercher' }));
  const row = adminPage.locator('tbody tr').filter({ hasText: 'Album privé' });
  await expect(row).toBeVisible();
  await expect(row).toContainText(user.email);
  await expect(row).toContainText('1 / 30');
  await expect(row).toContainText('free');

  await click(row.getByRole('button', { name: 'Désactiver' }));
  await expect(row.getByText('Désactivé')).toBeVisible();
  await pub.reload({ waitUntil: 'networkidle' });
  await expect(pub.getByText('Album indisponible')).toBeVisible();

  await click(row.getByRole('button', { name: 'Supprimer' }));
  await expect(adminPage.locator('tbody tr').filter({ hasText: 'Album privé' })).toHaveCount(0);
  await guest.close();
  await adminPage.close();
});

test('quota 30 bloque l import sans supprimer les photos, upgrade Pro debloque', async ({
  page,
  browser,
  albumBase,
}) => {
  const user = await signup(page, albumBase, { email: uniqueEmail() });
  const { Album, createAlbum, addPhotos } = await loadBackend();
  const created = await createAlbum(user._id, { name: 'Album quota' });
  const album = await Album.findById(created._id);
  const files = await imageFiles(30);
  await addPhotos(
    album,
    files.map(({ buffer, name }) => ({ buffer, originalname: name })),
  );

  await page.goto(`${albumBase}/dashboard/albums`, { waitUntil: 'networkidle' });
  await expect(page.locator('article').first().getByText('30/30 photos')).toBeVisible();

  await click(page.getByRole('link', { name: 'Gérer' }));
  await expect(page.getByRole('heading', { name: 'Album quota' })).toBeVisible();
  await expect(page.getByText(/30 \/ 30 utilisées · 0 restantes/)).toBeVisible();
  await expect(page.getByText(/aucune photo existante n’est supprimée/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importer des photos' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Photos de l’album (30)' })).toBeVisible();

  // Activation du forfait Pro via le back-office, puis nouvel import
  const adminPage = await browser.newPage();
  await signup(adminPage, albumBase, {
    email: uniqueEmail(),
    firstName: 'Admin',
    lastName: 'Plans',
    role: 'admin',
  });
  const activate = await adminPage.evaluate(async (userId) => {
    const refresh = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    const session = await refresh.json();
    const res = await fetch('/api/admin/plans/activate', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.data.accessToken}`,
      },
      body: JSON.stringify({ userId, planRequested: 'pro', durationMonths: 12 }),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }, String(user._id));
  expect(activate.status, JSON.stringify(activate.body)).toBe(200);
  await adminPage.close();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText(/30 \/ 100 utilisées · 70 restantes/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importer des photos' })).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles(await imageFiles(1));
  await expect(page.getByRole('heading', { name: 'Photos de l’album (31)' })).toBeVisible();
  await expect(page.getByText(/31 \/ 100 utilisées · 69 restantes/)).toBeVisible();
});
