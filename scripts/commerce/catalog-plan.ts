import { brand, catalog, categories, legacyFlavors, preservedWithoutVariants } from '../../src/lib/commerce/catalog-manifest';
import { planVariants } from '../../src/lib/commerce/catalog-reconciliation';

// Offline inventory only. No database or environment access.
console.log(JSON.stringify({ brand, categories, createProducts: catalog.filter(p => !p.existing),
  preserveProducts: [...catalog.filter(p => p.existing).map(p => p.slug), ...Object.keys(legacyFlavors), ...preservedWithoutVariants],
  variants: planVariants([]), legacyFlavors,
  limitation: 'Конфликты с базой неизвестны: снимок БД не предоставлен.' }, null, 2));