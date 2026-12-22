import { test, expect } from '@playwright/test';

const PHONE = '221765711533';
const WAVE_LINK = 'https://pay.wave.com/m/M_sn_mTGLL0uMRBOF/c/sn/';

function decodedMessage(href) {
  const url = new URL(href);
  expect(url.origin + url.pathname).toBe(`https://wa.me/${PHONE}`);
  return url.searchParams.get('text') || '';
}

function cardWithTitle(page, title) {
  return page
    .locator('main > div > div.grid > *')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .first();
}

const devices = [
  { name: 'ordinateur', viewport: { width: 1280, height: 800 }, mobile: false },
  { name: 'android', viewport: { width: 390, height: 844 }, mobile: true },
];

for (const device of devices) {
  test.describe(`Tarifs - WhatsApp sur ${device.name}`, () => {
    test.use({
      viewport: device.viewport,
      isMobile: device.mobile,
      hasTouch: device.mobile,
    });

    test.beforeEach(async ({ page }) => {
      await page.goto('/fr/tarifs');
    });

    test('choisir le pass ouvre le lien Wave et Nous contacter reste sur WhatsApp', async ({ page }) => {
      await page.route('**/api/upgrades/payment-info', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { waveLink: WAVE_LINK, orangeNumber: null, whatsapp: null } }),
        }),
      );
      await page.goto('/fr/tarifs');

      const passCard = cardWithTitle(page, 'Pass Événement');
      const passLink = passCard.getByRole('link', { name: 'Choisir le pass' });
      await expect(passLink).toBeVisible();
      await expect(passLink).toHaveAttribute('target', '_blank');
      await expect(passLink).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(passLink).toHaveAttribute('href', WAVE_LINK);

      const proCard = cardWithTitle(page, 'Pro');
      const proLink = proCard.getByRole('link', { name: 'Nous contacter' });
      await expect(proLink).toBeVisible();
      await expect(proLink).toHaveAttribute(
        'href',
        new RegExp(`^https://wa\\.me/${PHONE}\\?text=`),
      );
      const message = decodedMessage(await proLink.getAttribute('href'));
      expect(message).toContain("plus d'informations sur les offres et les tarifs");
      expect(message).toContain('activer mon compte');
    });

    test('le clic ouvre le paiement Wave dans un nouvel onglet', async ({ page }) => {
      await page.route('**/api/upgrades/payment-info', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { waveLink: WAVE_LINK, orangeNumber: null, whatsapp: null } }),
        }),
      );
      await page.route(`${WAVE_LINK}**`, (route) => route.abort());
      await page.goto('/fr/tarifs');
      const card = cardWithTitle(page, 'Pass Événement');
      const popupPromise = page.waitForEvent('popup');
      await card.getByRole('link', { name: 'Choisir le pass' }).click();

      const popup = await popupPromise;
      expect(popup.url()).toContain('pay.wave.com');
      await popup.close();
    });

    test('les badges de paiement affichent Wave cliquable et Orange Money sans lien', async ({ page }) => {
      await page.route('**/api/upgrades/payment-info', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { waveLink: WAVE_LINK, orangeNumber: null, whatsapp: null } }),
        }),
      );
      await page.goto('/fr/tarifs');

      const wave = page.getByRole('link', { name: 'Payer via Wave' });
      await expect(wave).toBeVisible();
      await expect(wave).toHaveAttribute('href', WAVE_LINK);
      await expect(wave.locator('svg')).toBeVisible();

      const orange = page.getByLabel('Orange Money', { exact: true });
      await expect(orange).toBeVisible();
      await expect(orange.locator('svg')).toBeVisible();
      await expect(orange.locator('a')).toHaveCount(0);
    });

    test('le lien de contact du layout pointe aussi vers le bon numero', async ({ page }) => {
      const link = page
        .locator('footer')
        .getByRole('link', { name: 'Contacter via WhatsApp' });
      await expect(link).toBeVisible();
      expect(decodedMessage(await link.getAttribute('href'))).toContain(
        'informations sur les offres et les tarifs',
      );
    });
  });
}
