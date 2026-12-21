const { test, expect } = require('@playwright/test');

async function openOfflineApp(page) {
  // Force the app's documented unconfigured-Firebase fallback before any SDK initialization.
  // Firebase SDK requests are also blocked so these tests cannot touch live accounts or Firestore.
  await page.route('**/firebase-config.js', route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: "const FIREBASE_CONFIG = { apiKey: 'DÁN_API_KEY' };"
  }));
  await page.route('https://www.gstatic.com/firebasejs/**', route => route.abort());
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Đang lưu trên máy này', { timeout: 20_000 });
  await expect(page.locator('#save')).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test('offline draft is recovered after reloading the page', async ({ page }) => {
  await openOfflineApp(page);
  const date = await page.locator('#date').inputValue();

  await page.locator('#bank').fill('125000');
  await expect.poll(async () => page.evaluate(d => {
    const draft = JSON.parse(localStorage.getItem('draft:' + d) || 'null');
    return draft && draft.bank === 125000;
  }, date)).toBeTruthy();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Đang lưu trên máy này', { timeout: 20_000 });
  await expect(page.locator('#bank')).toHaveValue('125.000');
});

test('manual save persists the daily record locally without Firebase', async ({ page }) => {
  await openOfflineApp(page);
  const date = await page.locator('#date').inputValue();

  await page.locator('#bank').fill('250000');
  await page.locator('#save').click();

  await expect.poll(async () => page.evaluate(d => {
    const days = JSON.parse(localStorage.getItem('local:days') || '{}');
    return days[d]?.bank === 250000;
  }, date)).toBe(true);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Đang lưu trên máy này', { timeout: 20_000 });
  await expect(page.locator('#bank')).toHaveValue('250.000');
});
