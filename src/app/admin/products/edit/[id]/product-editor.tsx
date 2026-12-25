'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ImageUploader from '@/components/admin/ImageUploader';
import type { Prisma } from '@prisma/client';
import CategorySelect from '@/app/admin/category-select';
import BrandSelect from '../../brand-select';

type Variant = { id?: string; name: string; sku: string; unitLabel: string; unitsPerPack: number; priceKgs: number; availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER'; isActive: boolean; flavor: string | null; packagingType: string | null; isDefault: boolean; sortOrder: number };
type Product = { id: string; name: string; slug: string; productCategoryId: string | null; brandId: string | null; sortOrder: number; form: string | null; description: string; subtitle: string | null; composition: string | null; seoTitle: string | null; seoDescription: string | null; shortBenefits: Prisma.JsonValue; howToUse: Prisma.JsonValue; cautions: Prisma.JsonValue; relatedSlugs: Prisma.JsonValue; priceKgs: number; oldPriceKgs: number | null; inStock: boolean; isActive: boolean; isFeatured: boolean; images: Prisma.JsonValue; saleVariants: Variant[] };

const emptyVariant: Variant = { name: '', sku: '', unitLabel: '', unitsPerPack: 1, priceKgs: 1, availability: 'OUT_OF_STOCK', isActive: false, flavor: null, packagingType: null, isDefault: false, sortOrder: 0 };

const contentFields = [
    ['subtitle', 'Краткое описание', false], ['composition', 'Состав', false],
    ['shortBenefits', 'Преимущества (по одному на строку)', true], ['howToUse', 'Применение (по одному пункту на строку)', true],
    ['cautions', 'Противопоказания (по одному пункту на строку)', true], ['relatedSlugs', 'Связанные товары: slug (по одному на строку)', true],
    ['seoTitle', 'SEO заголовок', false], ['seoDescription', 'SEO описание', false],
] as const;

export default function ProductEditor({ product }: { product: Product }) {
    const router = useRouter();
    const [data, setData] = useState(product);
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const [images, setImages] = useState(() => Array.isArray(product.images) ? product.images.flatMap(image => {
        if (typeof image === 'string') return [{ src: image, alt: product.name }];
        if (image && typeof image === 'object' && !Array.isArray(image) && typeof image.src === 'string') return [{ src: image.src, alt: typeof image.alt === 'string' ? image.alt : '' }];
        return [];
    }) : []);
    const [imagesChanged, setImagesChanged] = useState(false);
    const [contentEdits, setContentEdits] = useState<Record<string, string>>({});
    const [variant, setVariant] = useState<Variant>(emptyVariant);
    async function saveProduct(event: React.FormEvent) {
        event.preventDefault();
        if (product.isActive && !data.isActive && !window.confirm('Скрыть товар? История заказов сохранится.')) return;
        setError('');
        const { name, slug, description, priceKgs, oldPriceKgs, inStock, isActive, isFeatured } = data;
        try {
            const content = Object.fromEntries(contentFields.filter(([key]) => key in contentEdits).map(([key, , list]) => [key, list ? contentEdits[key].split('\n').map(s => s.trim()).filter(Boolean) : contentEdits[key]]));
            const response = await fetch(`/api/admin/products/${product.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug, description, priceKgs, oldPriceKgs, inStock, isActive, isFeatured, productCategoryId: data.productCategoryId, brandId: data.brandId, sortOrder: data.sortOrder, form: data.form, ...content, ...(imagesChanged ? { images } : {}) }) });
            if (!response.ok) { const result = await response.json(); setError(result.error || 'Не удалось сохранить товар'); return; }
            router.push('/admin/products'); router.refresh();
        } catch { setError('Не удалось сохранить товар'); }
    }
    async function saveVariant(event: React.FormEvent) {
        event.preventDefault(); setError('');
        try {
            const response = await fetch(`/api/admin/products/${product.id}/variants`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(variant) });
            const result = await response.json();
            if (!response.ok) { setError(result.error || 'Ошибка сохранения варианта'); return; }
            window.location.reload();
        } catch { setError('Не удалось сохранить вариант'); }
    }
    return <main className="mx-auto max-w-3xl space-y-6 p-6 text-[#29380E]">
        <Link href="/admin/products">← К товарам</Link>
        <h1 className="text-3xl font-bold">Редактирование товара</h1>
        <p role="status" className="rounded border border-amber-500 bg-amber-50 p-3">Витрина пока не синхронизирована с этими настройками. Изменения цен и видимости могут не отображаться покупателям.</p>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <form onSubmit={saveProduct} className="grid gap-3 rounded-xl bg-white p-5">
            <label>Название <input required className="block w-full border p-2" value={data.name} onChange={e => setData({ ...data, name: e.target.value })} /></label>
            <label>Slug <input required className="block w-full border p-2" value={data.slug} onChange={e => setData({ ...data, slug: e.target.value })} /></label>
            <CategorySelect value={data.productCategoryId} onChange={productCategoryId => setData({ ...data, productCategoryId })} />
            <BrandSelect value={data.brandId} onChange={brandId => setData({ ...data, brandId })} />
            <label>Форма выпуска <input maxLength={10000} className="block w-full border p-2" value={data.form ?? ''} onChange={e => setData({ ...data, form: e.target.value || null })} /></label>
            <label>Порядок сортировки <input type="number" required min="-2147483648" max="2147483647" className="block w-full border p-2" value={data.sortOrder} onChange={e => setData({ ...data, sortOrder: e.target.valueAsNumber })} /></label>
            <label>Описание <textarea required className="block w-full border p-2" value={data.description} onChange={e => setData({ ...data, description: e.target.value })} /></label>
            {contentFields.map(([key, label, list]) => {
                const original = product[key];
                const value = contentEdits[key] ?? (list && Array.isArray(original) ? original.filter((item): item is string => typeof item === 'string').join('\n') : typeof original === 'string' ? original : '');
                return <label key={key}>{label}{original === null && !(key in contentEdits) && <span> (используется прежний контент, если доступен)</span>}<textarea maxLength={10000} className="block w-full border p-2" value={value} onChange={e => setContentEdits({ ...contentEdits, [key]: e.target.value })} /></label>;
            })}
            <h2>Изображения</h2>
            {product.images === null && !imagesChanged && <p>Используются изображения из существующего содержимого. Изменение галереи заменит их.</p>}
            {product.images === null && !imagesChanged && <button type="button" onClick={() => { setImages([]); setImagesChanged(true); }}>Убрать существующие изображения</button>}
            <ImageUploader images={images} onChange={value => { setImages(value); setImagesChanged(true); }} onUploadingChange={setUploading} />
            <label>Цена, сом <input type="number" min="0" required className="block w-full border p-2" value={data.priceKgs} onChange={e => setData({ ...data, priceKgs: Number(e.target.value) })} /></label>
            <label>Старая цена, сом <input type="number" min="0" className="block w-full border p-2" value={data.oldPriceKgs ?? ''} onChange={e => setData({ ...data, oldPriceKgs: e.target.value === '' ? null : Number(e.target.value) })} /></label>
            <label><input type="checkbox" checked={data.inStock} onChange={e => setData({ ...data, inStock: e.target.checked })} /> В наличии</label>
            <label><input type="checkbox" checked={data.isActive} onChange={e => setData({ ...data, isActive: e.target.checked })} /> Показывать товар</label>
            <label><input type="checkbox" checked={data.isFeatured} onChange={e => setData({ ...data, isFeatured: e.target.checked })} /> Рекомендуемый товар</label>
            <button disabled={uploading} className="rounded bg-green-700 p-3 text-white disabled:opacity-50">Сохранить товар</button>
        </form>
        <section className="rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Фиксированные варианты</h2>
            {data.saleVariants.map(v => <button key={v.id} type="button" className="mr-2 mt-2 rounded border p-2" onClick={() => setVariant(v)}>{v.name} ({v.sku})</button>)}
            <form onSubmit={saveVariant} className="mt-4 grid gap-3">
                <label>Название <input required className="block w-full border p-2" value={variant.name} onChange={e => setVariant({ ...variant, name: e.target.value })} /></label>
                <label>SKU <input required className="block w-full border p-2" value={variant.sku} onChange={e => setVariant({ ...variant, sku: e.target.value })} /></label>
                <label>Единица <input required className="block w-full border p-2" value={variant.unitLabel} onChange={e => setVariant({ ...variant, unitLabel: e.target.value })} /></label>
                <label>Вкус <input maxLength={200} className="block w-full border p-2" value={variant.flavor ?? ''} onChange={e => setVariant({ ...variant, flavor: e.target.value || null })} /></label>
                <label>Тип упаковки <input maxLength={200} className="block w-full border p-2" value={variant.packagingType ?? ''} onChange={e => setVariant({ ...variant, packagingType: e.target.value || null })} /></label>
                <label>Порядок сортировки <input type="number" required min="-2147483648" max="2147483647" className="block w-full border p-2" value={variant.sortOrder} onChange={e => setVariant({ ...variant, sortOrder: e.target.valueAsNumber })} /></label>
                <label><input type="checkbox" checked={variant.isDefault} onChange={e => setVariant({ ...variant, isDefault: e.target.checked })} /> Вариант по умолчанию</label>
                <label>Количество в упаковке <input type="number" min="1" required className="block w-full border p-2" value={variant.unitsPerPack} onChange={e => setVariant({ ...variant, unitsPerPack: Number(e.target.value) })} /></label>
                <label>Цена, сом <input type="number" min="1" required className="block w-full border p-2" value={variant.priceKgs} onChange={e => setVariant({ ...variant, priceKgs: Number(e.target.value) })} /></label>
                <label>Наличие <select className="block w-full border p-2" value={variant.availability} onChange={e => setVariant({ ...variant, availability: e.target.value as Variant['availability'] })}><option value="IN_STOCK">В наличии</option><option value="OUT_OF_STOCK">Нет в наличии</option><option value="PREORDER">Под заказ</option></select></label>
                <label><input type="checkbox" checked={variant.isActive} onChange={e => setVariant({ ...variant, isActive: e.target.checked })} /> Активен</label>
                <button className="rounded bg-green-700 p-3 text-white">{variant.id ? 'Сохранить вариант' : 'Добавить вариант'}</button>
                {variant.id && <button type="button" onClick={() => setVariant(emptyVariant)}>Новый вариант</button>}
            </form>
        </section>
    </main>;
}