import { expect, test, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

const database = new URL(process.env.DATABASE_URL || '');
if (process.env.PLAYWRIGHT_ISOLATED !== '1' || database.hostname !== '127.0.0.1' ||
    database.pathname !== '/probiotic_e2e_test' || database.username !== 'e2e' ||
    process.env.DIRECT_URL !== process.env.DATABASE_URL) throw new Error('Недопустимая тестовая база');

const prisma = new PrismaClient();
test.afterAll(async () => { await prisma.$disconnect(); });

async function login(page: Page) {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/auth/login');
  await page.locator('input[type="email"]').fill('admin@example.invalid');
  await page.locator('input[type="password"]').fill('Synthetic-test-password-123');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin\/?$/, { timeout: 30000 });
}

test('E2E-01: редактирование товара и двух вариантов через админку', async ({ page }) => {
  const product = await prisma.product.findUniqueOrThrow({ where: { slug: 'e2e-no-variants' } });
  await login(page);
  await page.goto(`/admin/products/edit/${product.id}`);
  const productForm = page.locator('form').first();
  await productForm.getByLabel('Название', { exact: true }).fill('Тестовый товар E2E-01');
  await productForm.locator('textarea').first().fill('Изменённое тестовое описание E2E-01');
  const productResponse = page.waitForResponse(response => response.url().includes(`/api/admin/products/${product.id}`) && response.request().method() === 'PATCH');
  await productForm.getByRole('button', { name: 'Сохранить товар' }).click();
  const productResult = await productResponse;
  expect(productResult.status()).toBe(200);
  await expect(page).toHaveURL(/\/admin\/products$/);
  await page.goto(`/admin/products/edit/${product.id}`);
  const variantForm = page.locator('section form');
  for (const [name, sku, count, price] of [['1 бутылка', 'E2E-R1-BOTTLE-1', '1', '650'], ['10 бутылок', 'E2E-R1-BOTTLE-10', '10', '6500']]) {
    await variantForm.getByLabel('Название', { exact: true }).fill(name);
    await variantForm.getByLabel('SKU', { exact: true }).fill(sku);
    await variantForm.getByLabel('Единица', { exact: true }).fill('бутылка');
    await variantForm.getByLabel('Количество в упаковке').fill(count);
    await variantForm.getByLabel('Цена, сом').fill(price);
    await variantForm.locator('select').selectOption('IN_STOCK');
    await variantForm.getByLabel('Активен').check();
    await variantForm.getByRole('button', { name: 'Добавить вариант' }).click();
    await expect(page.getByRole('button', { name: `${name} (${sku})` })).toBeVisible();
  }
  await page.reload();
  await expect(productForm.getByLabel('Название', { exact: true })).toHaveValue('Тестовый товар E2E-01');
  await expect(productForm.locator('textarea').first()).toHaveValue('Изменённое тестовое описание E2E-01');
  const saved = await prisma.product.findUniqueOrThrow({ where: { id: product.id }, include: { saleVariants: true } });
  expect(saved.name).toBe('Тестовый товар E2E-01');
  expect(saved.description).toBe('Изменённое тестовое описание E2E-01');
  expect(saved.saleVariants.map(v => [v.sku, v.priceKgs, v.unitsPerPack]).sort()).toEqual([['E2E-R1-BOTTLE-1', 650, 1], ['E2E-R1-BOTTLE-10', 6500, 10]].sort());
  await page.goto('/product/e2e-no-variants');
  await expect(page.getByRole('heading', { name: 'Тестовый товар E2E-01' })).toBeVisible();
  await expect(page.getByText('Изменённое тестовое описание E2E-01').first()).toBeVisible();
  const select = page.locator('select').filter({ has: page.locator('option') }).first();
  for (const [sku, price] of [['E2E-R1-BOTTLE-1', '650'], ['E2E-R1-BOTTLE-10', '6 500']]) {
    const savedVariant = saved.saleVariants.find(v => v.sku === sku)!;
    await expect(select.locator(`option[value="${savedVariant.id}"]`)).toBeEnabled();
    await select.selectOption(savedVariant.id);
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'сом' })).toContainText(price);
  }
});

test('E2E-02: отключение и восстановление наличия варианта', async ({ page }) => {
  const product = await prisma.product.findUniqueOrThrow({ where: { slug: 'e2e-liquid' }, include: { saleVariants: true } });
  const selected = product.saleVariants.find(v => v.sku === 'e2e-liquid-1')!;
  await login(page);
  await page.goto(`/admin/products/edit/${product.id}`);
  const edit = async (availability: string) => {
    await page.getByRole('button', { name: `${selected.name} (${selected.sku})` }).click();
    await page.locator('section form select').selectOption(availability);
    const responsePromise = page.waitForResponse(response => response.url().includes(`/api/admin/products/${product.id}/variants`) && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Сохранить вариант' }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    await expect(page.locator('section form').getByRole('button', { name: 'Добавить вариант' })).toBeVisible();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: selected.id } })).availability).toBe(availability);
  };
  await edit('OUT_OF_STOCK');
  await page.goto('/product/e2e-liquid');
  await expect(page.locator(`select option[value="${selected.id}"]`)).toBeDisabled();
  await page.goto(`/admin/products/edit/${product.id}`);
  await edit('IN_STOCK');
  await page.goto('/product/e2e-liquid');
  await page.locator('select').filter({ has: page.locator(`option[value="${selected.id}"]`) }).selectOption(selected.id);
  const add = page.getByRole('button', { name: 'Добавить в корзину' });
  await expect(add).toBeEnabled();
  page.once('dialog', dialog => dialog.accept());
  await add.click();
  await page.goto('/cart');
  await expect(page.getByText(product.name, { exact: false }).first()).toBeVisible();
});