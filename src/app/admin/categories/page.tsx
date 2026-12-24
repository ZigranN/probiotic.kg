'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Category = { id: string; name: string; slug: string; description: string | null; isActive: boolean; sortOrder: number };
const empty = { name: '', slug: '', description: '', isActive: true, sortOrder: 0 };

export default function CategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [form, setForm] = useState(empty);
    const [id, setId] = useState<string | null>(null);
    const [error, setError] = useState('');
    async function load() {
        const response = await fetch('/api/admin/categories');
        if (!response.ok) throw new Error();
        setCategories((await response.json()).categories);
    }
    useEffect(() => {
        const controller = new AbortController();
        fetch('/api/admin/categories', { signal: controller.signal })
            .then(response => { if (!response.ok) throw new Error(); return response.json(); })
            .then(result => setCategories(result.categories))
            .catch(() => { if (!controller.signal.aborted) setError('Не удалось загрузить категории'); });
        return () => controller.abort();
    }, []);
    async function save(event: React.FormEvent) {
        event.preventDefault(); setError('');
        try {
            const response = await fetch(id ? `/api/admin/categories/${id}` : '/api/admin/categories', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
            const result = await response.json();
            if (!response.ok) { setError(result.error || 'Ошибка сохранения'); return; }
            setId(null); setForm(empty); await load();
        } catch { setError('Не удалось сохранить категорию'); }
    }
    return <main className="mx-auto max-w-3xl space-y-6 p-6 text-[#29380E]">
        <Link href="/admin">← В панель управления</Link>
        <h1 className="text-3xl font-bold">Категории товаров</h1>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="space-y-2">{categories.map(category => <button key={category.id} type="button" className="block w-full rounded border bg-white p-3 text-left" onClick={() => { setId(category.id); setForm({ name: category.name, slug: category.slug, description: category.description ?? '', isActive: category.isActive, sortOrder: category.sortOrder }); }}>{category.name} — {category.slug}{!category.isActive && ' (скрыта)'}</button>)}</div>
        <form onSubmit={save} className="grid gap-3 rounded-xl bg-white p-5">
            <h2 className="text-xl font-bold">{id ? 'Редактировать категорию' : 'Новая категория'}</h2>
            <label>Название <input required maxLength={200} className="block w-full border p-2" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <label>Slug <input required maxLength={200} pattern="[a-z0-9]+(-[a-z0-9]+)*" className="block w-full border p-2" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} /></label>
            <label>Описание <textarea maxLength={10000} className="block w-full border p-2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
            <label>Порядок <input type="number" required className="block w-full border p-2" value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: Number(e.target.value) })} /></label>
            <label><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Показывать категорию</label>
            <button className="rounded bg-green-700 p-3 text-white">Сохранить</button>
            {id && <button type="button" onClick={() => { setId(null); setForm(empty); }}>Новая категория</button>}
        </form>
    </main>;
}