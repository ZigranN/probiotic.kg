export type Availability = 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER';
export type Variant = {
  sku: string; name: string; unitsPerPack: number; priceKgs: number;
  isDefault?: boolean; availability: Availability; flavor?: string;
  packagingType?: string; kind?: 'FIXED' | 'CONFIGURABLE_BUNDLE';
};
export type CatalogProduct = {
  slug: string; name: string; category: string; legacyCategory: 'PROBIOTIC' | 'ACTIVES';
  existing: boolean; description?: string; variants: readonly Variant[];
};

const unavailable: Availability = 'OUT_OF_STOCK';
export const brand = { slug: 'energymax', name: 'EnergyMax Group', isActive: true, sortOrder: 10 } as const;
export const categories = [
  { slug: 'probiotics', name: 'Пробиотики' },
  { slug: 'amino-acids', name: 'Аминокислоты' },
  { slug: 'oral-care', name: 'Уход за полостью рта' },
  { slug: 'functional-nutrition', name: 'Функциональное питание' },
  { slug: 'suppositories', name: 'Свечи' },
] as const;

export const catalog: readonly CatalogProduct[] = [
  { slug: 'maxilin-liquid', name: 'Максилин жидкий', category: 'probiotics', legacyCategory: 'PROBIOTIC', existing: true, variants: [
    { sku: 'MAX-LIQ-500', name: '1 бутылка, 500 мл', unitsPerPack: 1, priceKgs: 650, availability: unavailable },
    { sku: 'MAX-LIQ-500-X10', name: '10 бутылок по 500 мл, 5 литров', unitsPerPack: 10, priceKgs: 6025, isDefault: true, availability: unavailable },
  ] },
  { slug: 'maxilin-dry', name: 'Максилин Казахстанский — сухой кисломолочный', category: 'probiotics', legacyCategory: 'PROBIOTIC', existing: true, variants: [
    { sku: 'MAX-DRY-01', name: '1 саше', unitsPerPack: 1, priceKgs: 350, availability: unavailable },
    { sku: 'MAX-DRY-10', name: '10 саше', unitsPerPack: 10, priceKgs: 2800, availability: unavailable },
    { sku: 'MAX-DRY-20', name: '20 саше', unitsPerPack: 20, priceKgs: 5525, isDefault: true, availability: unavailable },
    { sku: 'MAX-DRY-40', name: '40 саше', unitsPerPack: 40, priceKgs: 10625, availability: unavailable },
  ] },
  { slug: 'maxilin-trillion', name: 'Максилин Триллион — Шанхайский', category: 'probiotics', legacyCategory: 'PROBIOTIC', existing: false, description: 'Максилин Триллион в саше со вкусом яблока или маракуйи. Ассорти представлено в мягкой упаковке и твёрдой коробке.', variants: [
    { sku: 'MAX-TRI-APPLE-01', name: '1 саше — яблоко', unitsPerPack: 1, priceKgs: 200, flavor: 'Яблоко', availability: unavailable },
    { sku: 'MAX-TRI-PASSION-01', name: '1 саше — маракуйя', unitsPerPack: 1, priceKgs: 200, flavor: 'Маракуйя', availability: unavailable },
    { sku: 'MAX-TRI-SOFT-50', name: 'Ассорти, мягкая упаковка', unitsPerPack: 50, priceKgs: 6375, flavor: 'Яблоко и маракуйя', packagingType: 'Мягкая упаковка', isDefault: true, availability: 'IN_STOCK' },
    { sku: 'MAX-TRI-BOX-50', name: 'Ассорти, твёрдая коробка', unitsPerPack: 50, priceKgs: 7225, flavor: 'Яблоко и маракуйя', packagingType: 'Твёрдая коробка', availability: unavailable },
  ] },
  { slug: 'l-arginine-sublingual-gel', name: 'L-Аргинин EnergyMax Group', category: 'amino-acids', legacyCategory: 'ACTIVES', existing: true, variants: [
    { sku: 'ARG-CUMIN-01', name: 'Тмин', unitsPerPack: 1, priceKgs: 2800, flavor: 'Тмин', availability: unavailable },
    { sku: 'ARG-CUMIN-CLOVE-01', name: 'Тмин и гвоздика', unitsPerPack: 1, priceKgs: 2800, flavor: 'Тмин и гвоздика', availability: unavailable },
    { sku: 'ARG-CLOVE-01', name: 'Гвоздика', unitsPerPack: 1, priceKgs: 2800, flavor: 'Гвоздика', availability: unavailable },
    { sku: 'ARG-MINT-01', name: 'Мята', unitsPerPack: 1, priceKgs: 2800, flavor: 'Мята', availability: unavailable },
    { sku: 'ARG-MIX-04', name: 'Соберите свой набор', unitsPerPack: 4, priceKgs: 10625, kind: 'CONFIGURABLE_BUNDLE', isDefault: true, availability: unavailable },
  ] },
  { slug: 'probiotic-toothpaste-day-night', name: 'Пробиотическая зубная паста «День + Ночь»', category: 'oral-care', legacyCategory: 'ACTIVES', existing: false, description: 'Комплект для ежедневного ухода за полостью рта: одна дневная и одна ночная зубная паста.', variants: [
    { sku: 'PASTE-DAY-NIGHT-02', name: 'День + Ночь, 2 тюбика', unitsPerPack: 2, priceKgs: 1500, isDefault: true, availability: unavailable },
  ] },
];

export const legacyFlavors = {
  'l-arginine-gvozdika': 'clove', 'l-arginine-myata': 'mint',
  'l-arginine-tmin': 'cumin', 'l-arginine-tmin-gvozdika': 'cumin-clove',
} as const;
export const preservedWithoutVariants = ['vitgrass', 'maxilin-candles-classic'] as const;