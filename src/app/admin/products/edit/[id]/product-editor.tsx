'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Variant = { id?: string; name: string; sku: string; unitLabel: string; unitsPerPack: number; priceKgs: number; availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER'; isActive: boolean };
type Product = { id: string; name: string; slug: string; description: string; priceKgs: number; oldPriceKgs: number | null; inStock: boolean; isActive: boolean; isFeatured: boolean; saleVariants: Variant[] };

export default function ProductEditor({ product }: { product: Product }) {
    const router = useRouter();
    const [data, setData] = useState(product);
    const [error, setError] = useState('');
    const [variant, setVariant] = useState<Variant>({ name: '', sku: '', unitLabel: '', unitsPerPack: 1, priceKgs: 1, availability: 'OUT_OF_STOCK', isActive: false });
    async function saveProduct(event: React.FormEvent) {
        event.preventDefault();
        if (product.isActive && !data.isActive && !window.confirm('Скрыть товар? История заказов сохранится.')) return;
        setError('');
        const { name, slug, description, priceKgs, oldPriceKgs, inStock, isActive, isFeatured } = data;
        try {
            const response = await fetch(`/api/admin/products/${product.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug, description, priceKgs, oldPriceKgs, inStock, isActive, isFeatured }) });
            if (!response.ok) throw new Error();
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
            <label>Описание <textarea required className="block w-full border p-2" value={data.description} onChange={e => setData({ ...data, description: e.target.value })} /></label>
            <label>Цена, сом <input type="number" min="0" required className="block w-full border p-2" value={data.priceKgs} onChange={e => setData({ ...data, priceKgs: Number(e.target.value) })} /></label>
            <label>Старая цена, сом <input type="number" min="0" className="block w-full border p-2" value={data.oldPriceKgs ?? ''} onChange={e => setData({ ...data, oldPriceKgs: e.target.value === '' ? null : Number(e.target.value) })} /></label>
            <label><input type="checkbox" checked={data.inStock} onChange={e => setData({ ...data, inStock: e.target.checked })} /> В наличии</label>
            <label><input type="checkbox" checked={data.isActive} onChange={e => setData({ ...data, isActive: e.target.checked })} /> Показывать товар</label>
            <label><input type="checkbox" checked={data.isFeatured} onChange={e => setData({ ...data, isFeatured: e.target.checked })} /> Рекомендуемый товар</label>
            <button className="rounded bg-green-700 p-3 text-white">Сохранить товар</button>
        </form>
        <section className="rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Фиксированные варианты</h2>
            {data.saleVariants.map(v => <button key={v.id} type="button" className="mr-2 mt-2 rounded border p-2" onClick={() => setVariant(v)}>{v.name} ({v.sku})</button>)}
            <form onSubmit={saveVariant} className="mt-4 grid gap-3">
                <label>Название <input required className="block w-full border p-2" value={variant.name} onChange={e => setVariant({ ...variant, name: e.target.value })} /></label>
                <label>SKU <input required className="block w-full border p-2" value={variant.sku} onChange={e => setVariant({ ...variant, sku: e.target.value })} /></label>
                <label>Единица <input required className="block w-full border p-2" value={variant.unitLabel} onChange={e => setVariant({ ...variant, unitLabel: e.target.value })} /></label>
                <label>Количество в упаковке <input type="number" min="1" required className="block w-full border p-2" value={variant.unitsPerPack} onChange={e => setVariant({ ...variant, unitsPerPack: Number(e.target.value) })} /></label>
                <label>Цена, сом <input type="number" min="1" required className="block w-full border p-2" value={variant.priceKgs} onChange={e => setVariant({ ...variant, priceKgs: Number(e.target.value) })} /></label>
                <label>Наличие <select className="block w-full border p-2" value={variant.availability} onChange={e => setVariant({ ...variant, availability: e.target.value as Variant['availability'] })}><option value="IN_STOCK">В наличии</option><option value="OUT_OF_STOCK">Нет в наличии</option><option value="PREORDER">Под заказ</option></select></label>
                <label><input type="checkbox" checked={variant.isActive} onChange={e => setVariant({ ...variant, isActive: e.target.checked })} /> Активен</label>
                <button className="rounded bg-green-700 p-3 text-white">{variant.id ? 'Сохранить вариант' : 'Добавить вариант'}</button>
                {variant.id && <button type="button" onClick={() => setVariant({ name: '', sku: '', unitLabel: '', unitsPerPack: 1, priceKgs: 1, availability: 'OUT_OF_STOCK', isActive: false })}>Новый вариант</button>}
            </form>
        </section>
    </main>;
}