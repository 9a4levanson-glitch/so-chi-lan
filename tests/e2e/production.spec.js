const { test, expect } = require('@playwright/test');

test('production app shell and Google sign-in entry render', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle('Sổ của chị Lan');
  await expect(page.locator('h1')).toHaveText('Sổ của chị Lan');
  await expect(page.locator('#fbLogin')).toBeVisible({ timeout: 45_000 });
  const loginButton = page.locator('#fbLogin button');
  await expect(loginButton).toHaveText('Đăng nhập bằng Google');
  expect(await loginButton.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  expect(pageErrors).toEqual([]);
});

test('PWA manifest is valid and configured for standalone use', async ({ request }) => {
  const response = await request.get('manifest.json');
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.name).toBe('Sổ của chị Lan');
  expect(manifest.lang).toBe('vi');
  expect(manifest.display).toBe('standalone');
  expect(manifest.scope).toBe('./');
  expect(manifest.start_url).toBe('./');
});

test('mobile layout has no horizontal page overflow', async ({ page }) => {
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#fbLogin')).toBeVisible({ timeout: 45_000 });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('service worker registers on the secure production origin', async ({ page }) => {
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect.poll(async () => page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    return Boolean(await navigator.serviceWorker.getRegistration());
  }), { timeout: 20_000 }).toBe(true);
});

test('legacy import page containing private business data is not published', async ({ request }) => {
  const response = await request.get('import.html');
  expect(response.status()).toBe(404);
});
