import { test, expect } from '@playwright/test';

const EMAIL = process.env.DEMO_EMAIL || '';
const PASSWORD = process.env.DEMO_PASSWORD || '';
const OFFICIAL_URL = 'https://mon-celebra.vercel.app';

test.skip(!EMAIL || !PASSWORD, 'Identifiants de demo requis (DEMO_EMAIL / DEMO_PASSWORD)');

async function login(page) {
  await page.goto('/fr/connexion', { waitUntil: 'domcontentloaded' });
  await page.fill('input[name="identifier"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard/, { timeout: 15000 });
  await expect(page.getByTestId('share-site-button')).toBeVisible();
}

test('bouton fixe Partager Mon Celebra : visible et sans debordement sur mobile et desktop', async ({ page }) => {
  await login(page);

  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const button = page.getByTestId('share-site-button');
    await expect(button).toBeVisible();
    await expect(button).toContainText('Partager Mon Celebra');
    const before = await button.boundingBox();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const after = await button.boundingBox();
    expect(Math.abs(after.y - before.y)).toBeLessThan(2);
    const state = await page.evaluate(() => {
      const fab = document.querySelector('[data-testid="share-site-button"]').getBoundingClientRect();
      const overlapping = [...document.querySelectorAll('a, button')].filter((el) => {
        if (el.matches('[data-testid="share-site-button"], [data-testid="share-site-options"]')) return false;
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return false;
        return Math.max(0, Math.min(fab.right, b.right) - Math.max(fab.left, b.left)) *
          Math.max(0, Math.min(fab.bottom, b.bottom) - Math.max(fab.top, b.top)) > 0;
      }).map((el) => el.textContent.trim().slice(0, 40));
      return { overlapping, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    expect(state.overflow).toBe(false);
    expect(state.overlapping).toEqual([]);
  }
});

test('sans partage natif : modale avec invitation, copie du lien et tous les canaux', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  await page.getByTestId('share-site-button').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(OFFICIAL_URL);

  const expectedInvite = '🎉 Découvrez Mon Celebra ! Créez et partagez facilement vos invitations pour vos mariages, anniversaires, baptêmes et autres événements. Rejoignez-nous dès maintenant : https://mon-celebra.vercel.app';
  const hrefs = await page.evaluate(() =>
    ['whatsapp', 'facebook', 'telegram', 'sms', 'email'].reduce((acc, key) => {
      const el = document.querySelector(`[data-testid="share-site-${key}"]`);
      acc[key] = el?.getAttribute('href') || '';
      return acc;
    }, {}),
  );
  expect(hrefs.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(expectedInvite)}`);
  expect(hrefs.facebook).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(OFFICIAL_URL)}`);
  expect(hrefs.telegram).toBe(
    `https://t.me/share/url?url=${encodeURIComponent(OFFICIAL_URL)}&text=${encodeURIComponent(expectedInvite)}`,
  );
  expect(hrefs.sms).toBe(`sms:?&body=${encodeURIComponent(expectedInvite)}`);
  expect(hrefs.email).toContain(encodeURIComponent(expectedInvite));
  await expect(page.getByTestId('share-site-messenger')).toBeVisible();

  await page.getByTestId('share-site-copy').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(OFFICIAL_URL);

  await page.getByTestId('share-site-invite').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expectedInvite);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('avec partage natif : ouverture directe et options supplementaires', async ({ page }) => {
  await page.addInitScript(() => {
    window.__shareCalls = [];
    Object.defineProperty(navigator, 'share', {
      value: async (data) => {
        window.__shareCalls.push(data);
      },
      configurable: true,
    });
  });

  await login(page);
  await page.getByTestId('share-site-button').click();
  let calls = await page.evaluate(() => window.__shareCalls);
  expect(calls.length).toBe(1);
  expect(calls[0].url).toBe(OFFICIAL_URL);
  expect(calls[0].text).toContain('🎉 Découvrez Mon Celebra !');

  await page.getByTestId('share-site-options').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByTestId('share-site-native')).toBeVisible();

  await page.getByTestId('share-site-invite').click();
  calls = await page.evaluate(() => window.__shareCalls);
  expect(calls.length).toBe(2);
  expect(calls[1].text).toContain(OFFICIAL_URL);
  await expect(page.getByRole('dialog')).toBeHidden();
});
