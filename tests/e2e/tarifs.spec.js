import { test, expect } from '@playwright/test';

const PHONE = '221765711533';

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

    test('choisir le pass transmet le bon nom et le vrai prix', async ({ page }) => {
      for (const title of ['Pass Événement', 'Pro']) {
        const card = cardWithTitle(page, title);
        const displayedPrice = (await card.locator('p.numeric').innerText()).replace(/[^\d]/g, '');
        const label = title === 'Pro' ? 'Nous contacter' : 'Choisir le pass';
        const link = card.getByRole('link', { name: label });

        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(link).toHaveAttribute(
          'href',
          new RegExp(`^https://wa\\.me/${PHONE}\\?text=`),
        );

        const message = decodedMessage(await link.getAttribute('href'));
        if (title === 'Pass Événement') {
          expect(message).toContain('Pass sélectionné : Pass Événement');
          expect(message.replace(/[\u202f\u00a0\s]/g, '')).toContain(
            `Prix:${displayedPrice}FCFA.`,
          );
        } else {
          expect(message).toContain("plus d'informations sur les offres et les tarifs");
          expect(message).toContain('activer mon compte');
        }
      }
    });

    test('le clic ouvre une conversation dans un nouvel onglet', async ({ page }) => {
      await page.route(`https://wa.me/${PHONE}**`, (route) => route.abort());
      const card = cardWithTitle(page, 'Pass Événement');
      const popupPromise = page.waitForEvent('popup');
      await card.getByRole('link', { name: 'Choisir le pass' }).click();

      const popup = await popupPromise;
      // wa.me redirige vers WhatsApp Web quand l'application n'est pas installee.
      expect(popup.url()).toMatch(
        new RegExp(`wa\\.me/${PHONE}|api\\.whatsapp\\.com/send/\\?phone=${PHONE}`),
      );
      await popup.close();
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
