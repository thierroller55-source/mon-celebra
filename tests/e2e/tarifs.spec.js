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

async function mockPaymentInfo(page, waveLink = WAVE_LINK) {
  await page.route('**/api/upgrades/payment-info', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { waveLink, orangeNumber: null, whatsapp: null } }),
    }),
  );
}

const devices = [
  { name: 'ordinateur', viewport: { width: 1280, height: 800 }, mobile: false },
  { name: 'android', viewport: { width: 390, height: 844 }, mobile: true },
];

for (const device of devices) {
  test.describe(`Tarifs - paiement sur ${device.name}`, () => {
    test.use({
      viewport: device.viewport,
      isMobile: device.mobile,
      hasTouch: device.mobile,
    });

    test.beforeEach(async ({ page }) => {
      await mockPaymentInfo(page);
      await page.goto('/fr/tarifs');
    });

    test('payer remplace les textes WhatsApp et ouvre le choix Wave / Orange Money', async ({ page }) => {
      await expect(page.getByRole('link', { name: 'Choisir le pass' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Nous contacter' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: /wa\.me/ })).toHaveCount(0);

      for (const title of ['Pass Événement', 'Pro']) {
        const card = cardWithTitle(page, title);
        const displayedPrice = (await card.locator('p.numeric').innerText()).replace(/[^\d]/g, '');
        await card.getByRole('button', { name: 'Payer maintenant' }).click();

        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog).toContainText(title);
        const dialogText = (await dialog.innerText()).replace(/[\u202f\u00a0\s]/g, '');
        expect(dialogText).toContain(`${displayedPrice}FCFA`);

        const wave = dialog.getByRole('link', { name: 'Payer avec Wave' });
        await expect(wave).toBeVisible();
        await expect(wave).toHaveAttribute('href', WAVE_LINK);
        await expect(wave).toHaveAttribute('target', '_blank');
        await expect(wave).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(wave.locator('svg')).toBeVisible();

        const orange = dialog.getByLabel('Orange Money', { exact: true });
        await expect(orange).toBeVisible();
        await expect(orange.locator('svg')).toBeVisible();
        await expect(orange.locator('a')).toHaveCount(0);

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      }
    });

    test('le clic sur Wave ouvre le paiement dans un nouvel onglet', async ({ page }) => {
      await page.route(`${WAVE_LINK}**`, (route) => route.abort());
      const card = cardWithTitle(page, 'Pass Événement');
      await card.getByRole('button', { name: 'Payer maintenant' }).click();

      const popupPromise = page.waitForEvent('popup');
      await page.getByRole('link', { name: 'Payer avec Wave' }).click();

      const popup = await popupPromise;
      expect(popup.url()).toContain('pay.wave.com');
      await popup.close();
    });

    test('les badges de paiement affichent Wave cliquable et Orange Money sans lien', async ({ page }) => {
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
