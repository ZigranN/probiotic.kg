import { expect, test } from '@playwright/test';

test('тестовый администратор входит в панель', async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === 'localhost' ? route.continue() : route.abort();
  });
  await page.goto('/auth/login');
  await page.locator('input[type="email"]').fill('admin@example.invalid');
  await page.locator('input[type="password"]').fill('Synthetic-test-password-123');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin\/?$/, { timeout: 30000 });
  await page.goto('/admin/products');
  await expect(page.getByText('Тестовый жидкий Максилин')).toBeVisible();
});