import { test, expect } from '@playwright/test';

const PHONE = '221765711533';
const WAVE_LINK = 'https://pay.wave.com/m/M_sn_mTGLL0uMRBOF/c/sn/';
const WAVE_LOGO = '/images/payments/wave-logo.png';
const ORANGE_LOGO = '/images/payments/orange-money-logo.svg';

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

async function mockPaymentInfo(page, data = { waveLink: WAVE_LINK, orangeMoneyLink: null, orangeNumber: null, whatsapp: null }) {
  await page.route('**/api/upgrades/payment-info', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data }),
    }),
  );
}

async function expectLogos(page, container) {
  const waveLogo = container.locator(`img[src="${WAVE_LOGO}"]`);
  const orangeLogo = container.locator(`img[src="${ORANGE_LOGO}"]`);
  await expect(waveLogo).toBeVisible();
  await expect(orangeLogo).toBeVisible();
  expect(await waveLogo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await orangeLogo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
}

const devices = [
  { name: 'ordinateur', viewport: { width: 1280, height: 800 }, mobile: false },
  { name: 'tablette', viewport: { width: 820, height: 1180 }, mobile: false },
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

    test('payer remplace les textes WhatsApp et ouvre le choix Wave / Orange Money avec logos officiels', async ({ page }) => {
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
        await expectLogos(page, dialog);

        const wave = dialog.getByRole('link', { name: 'Payer avec Wave' });
        await expect(wave).toBeVisible();
        await expect(wave).toHaveAttribute('href', WAVE_LINK);
        await expect(wave).toHaveAttribute('target', '_blank');
        await expect(wave).toHaveAttribute('rel', 'noopener noreferrer');

        const orange = dialog.getByLabel('Orange Money', { exact: true });
        await expect(orange).toBeVisible();
        await expect(orange.locator('a')).toHaveCount(0);

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      }
    });

    test('le clic sur Wave redirige directement vers le paiement Wave', async ({ page }) => {
      await page.route(`${WAVE_LINK}**`, (route) => route.abort());
      const card = cardWithTitle(page, 'Pass Événement');
      await card.getByRole('button', { name: 'Payer maintenant' }).click();

      const popupPromise = page.waitForEvent('popup');
      await page.getByRole('dialog').getByRole('link', { name: 'Payer avec Wave' }).click();

      const popup = await popupPromise;
      expect(popup.url()).toMatch(/^https:\/\/pay\.wave\.com\/m\/M_sn_mTGLL0uMRBOF/);
      await popup.close();
    });

    test('Wave reste directement accessible meme si le backend ne renvoie pas de lien', async ({ page }) => {
      await mockPaymentInfo(page, { waveLink: null, orangeMoneyLink: null, orangeNumber: null, whatsapp: null });
      await page.goto('/fr/tarifs');
      await cardWithTitle(page, 'Pass Événement').getByRole('button', { name: 'Payer maintenant' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('link', { name: 'Payer avec Wave' })).toHaveAttribute('href', WAVE_LINK);
      await expect(dialog.getByLabel('Orange Money', { exact: true }).locator('a')).toHaveCount(0);
    });

    test('les logos officiels s affichent dans la section paiement et aucun faux succes', async ({ page }) => {
      const paymentSection = page.locator('main .glass-card').filter({ hasText: 'Wave et Orange Money' }).first();
      await expectLogos(page, paymentSection);

      const wave = page.getByRole('link', { name: 'Payer avec Wave' }).first();
      await expect(wave).toHaveAttribute('href', WAVE_LINK);

      const orange = page.getByLabel('Orange Money', { exact: true }).first();
      await expect(orange.locator('a')).toHaveCount(0);
      await expect(page.getByText(/paiement réussi|payment successful/i)).toHaveCount(0);
    });

    test('les limites des formules et la marque Pro sont affichees', async ({ page }) => {
      await expect(cardWithTitle(page, 'Gratuit')).toContainText('10 événements actifs');
      await expect(cardWithTitle(page, 'Pass Événement')).toContainText('20 événements par pass');

      const proCard = cardWithTitle(page, 'Pro');
      await expect(proCard).toContainText('50 photos par événement');
      await expect(proCard).toContainText('Marque « Créé avec Mon Celebra » visible');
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

test('Tarifs : prix, limites par album et message WhatsApp pré-rempli par formule', async ({ page }) => {
  await mockPaymentInfo(page);
  await page.goto('/fr/tarifs');

  const expected = [
    { title: 'Gratuit', price: 'Gratuit', album: '30 photos par album' },
    { title: 'Pass Événement', price: '2 500 FCFA', album: '50 photos par album' },
    { title: 'Pro', price: '3 000 FCFA', album: '100 photos par album' },
  ];
  for (const { title, price, album } of expected) {
    const card = cardWithTitle(page, title);
    await expect(card.locator('p.numeric')).toHaveText(price);
    await expect(card).toContainText(album);
  }

  const passCard = cardWithTitle(page, 'Pass Événement');
  await passCard.getByRole('button', { name: 'Payer maintenant' }).click();
  const dialog = page.getByRole('dialog');
  const whatsapp = dialog.getByRole('link', { name: /Confirmer via WhatsApp/ });
  await expect(whatsapp).toBeVisible();
  const normalize = (text) => text.replace(/[\u202f\u00a0\s]/g, ' ');
  const message = normalize(decodedMessage(await whatsapp.getAttribute('href')));
  expect(message).toContain('Pass Événement');
  expect(message).toContain('2 500 FCFA');
  await page.keyboard.press('Escape');

  await cardWithTitle(page, 'Pro').getByRole('button', { name: 'Payer maintenant' }).click();
  const proMessage = normalize(
    decodedMessage(await dialog.getByRole('link', { name: /Confirmer via WhatsApp/ }).getAttribute('href')),
  );
  expect(proMessage).toContain('Pro');
  expect(proMessage).toContain('3 000 FCFA');
});

test('Tarifs : met en évidence la formule actuelle de l’utilisateur', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('celebra_session', '1'));
  await page.route('**/api/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          accessToken: 'test-token',
          user: { id: 'u1', firstName: 'Awa', lastName: 'Diop', plan: 'pro', proUntil: null },
        },
      }),
    }),
  );
  await mockPaymentInfo(page);
  await page.goto('/fr/tarifs');

  const proCard = cardWithTitle(page, 'Pro');
  await expect(proCard).toContainText('Votre formule actuelle');
  await expect(proCard.getByRole('button', { name: 'Gérer mon compte' })).toBeVisible();
  await expect(cardWithTitle(page, 'Gratuit')).not.toContainText('Votre formule actuelle');
});
