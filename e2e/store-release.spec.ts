import { expect, test, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

const database = new URL(process.env.DATABASE_URL || '');
if (process.env.PLAYWRIGHT_ISOLATED !== '1' || database.hostname !== '127.0.0.1' ||
    database.pathname !== '/probiotic_e2e_test' || database.username !== 'e2e' ||
    process.env.DIRECT_URL !== process.env.DATABASE_URL) throw new Error('Недопустимая тестовая база');
const prisma = new PrismaClient();
test.afterAll(async () => { await prisma.$disconnect(); });

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
});

async function add(page: Page, slug: string, variantId?: string) {
  await page.goto(`/product/${slug}`);
  if (variantId) await page.locator(`select:has(option[value="${variantId}"])`).selectOption(variantId);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Добавить в корзину' }).click();
  await page.goto('/cart');
}

async function checkoutFields(page: Page) {
  await page.getByLabel('Ваше имя').fill('Тестовый покупатель');
  await page.getByLabel('Телефон или WhatsApp').fill('0700000000');
  await page.getByLabel('Город').fill('Бишкек');
  await page.locator('input[type="checkbox"]').check();
}

test('FINAL-01: каталог, упаковка, сохранение корзины и WhatsApp', async ({ page }) => {
  const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'e2e-liquid-2' } });
  await page.goto('/product');
  await page.getByRole('link', { name: /Тестовый жидкий Максилин/ }).first().click();
  await page.locator(`select:has(option[value="${variant.id}"])`).selectOption(variant.id);
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'сом' })).toContainText('6 500');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Добавить в корзину' }).click();
  await page.goto('/cart');
  await expect(page.getByText('6500 сом').first()).toBeVisible();
  await page.getByLabel('Способ получения').selectOption('delivery');
  await expect(page.getByText('Бесплатно', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('6500 сом').first()).toBeVisible();
  await checkoutFields(page);
  await page.getByLabel('Способ получения').selectOption('delivery');
  await page.getByLabel('Адрес доставки').fill('Тестовый адрес');
  const request = page.waitForRequest(request => request.url().startsWith('https://wa.me/'));
  await page.getByRole('button', { name: 'Оформить в WhatsApp' }).click();
  const url = new URL((await request).url());
  const message = url.searchParams.get('text') || '';
  expect(message).toContain('Тестовый жидкий Максилин');
  expect(message).toContain(variant.name);
  expect(message).toContain(variant.sku);
  expect(message).toContain('6500 сом');
  expect(message).toContain('1 шт.');
  await page.goto('/cart');
  await expect(page.getByText('6500 сом').first()).toBeVisible();
});

test('FINAL-01: границы доставки в корзине', async ({ page }) => {
  for (const price of [4999, 5000, 5001]) {
    await page.goto('/cart');
    await page.evaluate(() => localStorage.clear());
    await add(page, `e2e-delivery-${price}`);
    const delivery = page.getByLabel('Способ получения');
    await expect(delivery.locator('option[value="delivery"]')).toHaveCount(price < 5000 ? 0 : 1);
    await expect(delivery).toHaveValue('pickup');
    if (price >= 5000) {
      await delivery.selectOption('delivery');
      await expect(page.getByText('Бесплатно', { exact: true })).toBeVisible();
    }
  }
});

test('FINAL-01: изменение цены и запрет недоступного варианта', async ({ page }) => {
  const product = await prisma.product.findUniqueOrThrow({ where: { slug: 'e2e-dry' }, include: { saleVariants: true } });
  const variant = product.saleVariants.find(v => v.sku === 'e2e-dry-1')!;
  await add(page, product.slug, variant.id);
  await page.goto('/auth/login');
  await page.locator('input[type="email"]').fill('admin@example.invalid');
  await page.locator('input[type="password"]').fill('Synthetic-test-password-123');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin\/?$/);
  const edit = async (price: string, availability: string) => {
    await page.goto(`/admin/products/edit/${product.id}`);
    await page.getByRole('button', { name: `${variant.name} (${variant.sku})` }).click();
    const form = page.locator('section form');
    await form.getByLabel('Цена, сом').fill(price);
    await form.locator('select').selectOption(availability);
    const response = page.waitForResponse(r => r.url().includes('/variants') && r.request().method() === 'POST');
    await form.getByRole('button', { name: 'Сохранить вариант' }).click();
    expect((await response).status()).toBe(200);
  };
  await edit('400', 'IN_STOCK');
  await page.goto('/cart');
  await checkoutFields(page);
  const confirmation = new Promise<string>(resolve => page.once('dialog', dialog => { resolve(dialog.message()); void dialog.dismiss(); }));
  await page.getByRole('button', { name: 'Оформить в WhatsApp' }).click();
  expect(await confirmation).toContain('400 сом');
  await edit('400', 'OUT_OF_STOCK');
  await page.goto('/cart');
  await checkoutFields(page);
  const alert = new Promise<string>(resolve => page.once('dialog', dialog => { resolve(dialog.message()); void dialog.accept(); }));
  await page.getByRole('button', { name: 'Оформить в WhatsApp' }).click();
  expect(await alert).toContain('Не удалось подтвердить наличие и цены');
});

test('FINAL-01: метаданные и данные товара', async ({ page }) => {
  await page.goto('/product/e2e-liquid?utm_source=test');
  await expect(page.locator('h1')).toContainText('Тестовый жидкий Максилин');
  await expect(page).toHaveTitle(/Тестовый жидкий Максилин/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.probiotic.kg/product/e2e-liquid');
  await expect(page.getByText('Изображение отсутствует').first()).toBeVisible();
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  const product = schemas.map(text => JSON.parse(text)).find(value => value['@type'] === 'Product');
  expect(Number(product.offers.price)).toBe(650);
  expect(product.offers.availability).toContain('InStock');
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'сом' })).toContainText('650');
});