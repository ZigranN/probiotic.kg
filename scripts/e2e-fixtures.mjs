import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const url = new URL(process.env.DATABASE_URL || '');
if (process.env.PLAYWRIGHT_ISOLATED !== '1' || url.hostname !== '127.0.0.1' ||
    url.pathname !== '/probiotic_e2e_test' || url.username !== 'e2e' ||
    process.env.DIRECT_URL !== process.env.DATABASE_URL) {
  throw new Error('Refusing to write outside the isolated E2E database');
}
const prisma = new PrismaClient();
async function main() {
  const [identity] = await prisma.$queryRaw`SELECT current_database() AS database, current_user AS username`;
  if (identity.database !== 'probiotic_e2e_test' || identity.username !== 'e2e') throw new Error('Unexpected database identity');
  const passwordHash = await hash('Synthetic-test-password-123', 10);
  await prisma.user.createMany({ data: [
    { email: 'admin@example.invalid', role: 'ADMIN', passwordHash },
    { email: 'user@example.invalid', role: 'USER', passwordHash },
  ] });
  const products = [
    { slug: 'e2e-liquid', name: 'Тестовый жидкий Максилин', prices: [650, 6500], units: [1, 10] },
    { slug: 'e2e-dry', name: 'Тестовый сухой Максилин', prices: [350, 2750, 5525, 10625], units: [1, 10, 20, 40] },
    { slug: 'e2e-shanghai', name: 'Тестовый Shanghai', prices: [200, 6375, 7225], units: [1, 50, 50] },
    { slug: 'e2e-no-variants', name: 'Тестовый товар без вариантов', prices: [] },
    { slug: 'e2e-inactive', name: 'Тестовый скрытый товар', prices: [], isActive: false },
    ...[4999, 5000, 5001].map(price => ({ slug: `e2e-delivery-${price}`, name: `Тест доставки ${price}`, prices: [price], units: [1] })),
  ];
  for (const product of products) {
    await prisma.product.create({ data: {
      slug: product.slug, name: product.name, category: 'PROBIOTIC', description: 'Тестовое описание',
      shortBenefits: [], images: [{ url: '/images/larginine.webp', alt: 'Тестовое изображение' }, { url: '/images/larginine.webp', alt: 'Второе тестовое изображение' }],
      priceKgs: product.prices[0] || 500, inStock: true, isActive: product.isActive !== false,
      saleVariants: { create: product.prices.map((priceKgs, index) => ({
        sku: `${product.slug}-${index + 1}`, name: `Упаковка ${index + 1}`, unitLabel: 'шт.',
        unitsPerPack: product.units[index], priceKgs, availability: product.slug === 'e2e-shanghai' && index === 2 ? 'OUT_OF_STOCK' : 'IN_STOCK',
      })) },
    } });
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());