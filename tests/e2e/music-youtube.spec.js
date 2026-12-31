import { test, expect } from '@playwright/test';

async function mockFormApis(page) {
  await page.addInitScript(() => localStorage.setItem('celebra_session', '1'));
  await page.route('**/api/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          accessToken: 'test-token',
          user: {
            id: 'u1',
            firstName: 'Awa',
            lastName: 'Diop',
            plan: 'pro',
            emailVerified: true,
            isEmailVerified: true,
          },
        },
      }),
    }),
  );
  await page.route('**/api/categories*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          categories: [
            {
              _id: 'c1',
              slug: 'graduation',
              name: 'Remise de diplôme',
              icon: '🎓',
              description: 'Célébrez une réussite',
            },
          ],
        },
      }),
    }),
  );
  await page.route('**/api/templates*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) }),
  );
}

test('création d’événement : un lien YouTube devient un aperçu intégré', async ({ page }) => {
  await mockFormApis(page);
  await page.goto('/fr/dashboard/creer/graduation');

  const linkInput = page.locator('#musicLink');
  await expect(linkInput).toBeVisible();
  await linkInput.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await page.getByRole('button', { name: 'Utiliser ce lien' }).click();

  const iframe = page.locator('iframe[src*="youtube-nocookie.com/embed/"]');
  await expect(iframe).toBeVisible();
  await expect(iframe).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('création d’événement : les liens de streaming non YouTube restent refusés', async ({ page }) => {
  await mockFormApis(page);
  await page.goto('/fr/dashboard/creer/graduation');

  await page.locator('#musicLink').fill('https://open.spotify.com/track/123456');
  await page.getByRole('button', { name: 'Utiliser ce lien' }).click();
  await expect(page.getByRole('alert')).toContainText('pas un fichier audio direct');
});
