import { expect, test } from '@playwright/test';

test('информационная страница не публикует вымышленное предложение', async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === 'localhost' ? route.continue() : route.abort();
  });
  await page.goto('/maxilin/superprobiotic');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByText('Изображение товара отсутствует')).toBeVisible();
  await expect(page.locator('img[src*="superprobiotic.jpeg"]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('7 800');
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  for (const script of scripts) {
    expect(JSON.stringify(JSON.parse(script))).not.toContain('"@type":"Offer"');
  }
});