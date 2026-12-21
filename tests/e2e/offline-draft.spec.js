const { test, expect } = require('@playwright/test');

// Keep the offline-only fixture isolated from the production service worker cache.
test.use({ serviceWorkers: 'block' });

async function openOfflineApp(page) {
  // Route all requests so the test deterministically substitutes the Firebase config.
  // This prevents authentication and Firestore initialization; no live account is used.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://9a4levanson-glitch.github.io' && url.pathname.endsWith('/firebase-config.js')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: "const FIREBASE_CONFIG = { apiKey: 'DÁN_API_KEY' };"
      });
    }
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
      return route.abort();
    }
    return route.continue();
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Đang lưu trên máy này', { timeout: 20_000 });
  await expect(page.locator('#save')).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  // addInitScript runs again after page.reload(); clear only once per isolated test tab.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('__so_chi_lan_offline_test_initialized') !== '1') {
      localStorage.clear();
      sessionStorage.setItem('__so_chi_lan_offline_test_initialized', '1');
    }
  });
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


test('offline debt entries and paid status survive a reload', async ({ page }) => {
  await openOfflineApp(page);
  await page.locator('[data-v="debt"]').click();

  await page.locator('#dWho').fill('Khách kiểm thử');
  await page.locator('#dAmt').fill('85000');
  await page.locator('#dOwe').click();

  const id = await expect.poll(async () => page.evaluate(() => {
    const debts = JSON.parse(localStorage.getItem('local:debts') || '{}');
    return Object.values(debts).find(x => x.who === 'Khách kiểm thử')?.id || null;
  })).toBeTruthy().then(() => page.evaluate(() => {
    const debts = JSON.parse(localStorage.getItem('local:debts') || '{}');
    return Object.values(debts).find(x => x.who === 'Khách kiểm thử').id;
  }));

  await expect(page.locator('#dList')).toContainText('Khách kiểm thử');
  const paidButton = page.locator('[data-dpaid="' + id + '"]');
  await paidButton.click();
  await paidButton.click();

  await expect.poll(async () => page.evaluate(id => {
    const debts = JSON.parse(localStorage.getItem('local:debts') || '{}');
    return debts[id]?.paid === true;
  }, id)).toBe(true);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Đang lưu trên máy này', { timeout: 20_000 });
  await page.locator('[data-v="debt"]').click();
  await expect(page.locator('#dHist')).toContainText('Khách kiểm thử');
  await expect(page.locator('#dList')).not.toContainText('Khách kiểm thử');
});
