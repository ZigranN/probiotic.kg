'use client';

import { useEffect, useState } from 'react';

type Category = { id: string; name: string; isActive: boolean };

export default function CategorySelect({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
    const [categories, setCategories] = useState<Category[]>([]);
    const [error, setError] = useState(false);
    useEffect(() => {
        fetch('/api/admin/categories').then(response => {
            if (!response.ok) throw new Error();
            return response.json();
        }).then(data => setCategories(data.categories)).catch(() => setError(true));
    }, []);
    return <label>Категория витрины
        <select className="block w-full border p-2" value={value ?? ''} onChange={event => onChange(event.target.value || null)}>
            <option value="">Без категории</option>
            {categories.filter(category => category.isActive || category.id === value).map(category => <option key={category.id} value={category.id}>{category.name}{!category.isActive ? ' (скрыта)' : ''}</option>)}
        </select>
        {error && <span role="alert">Не удалось загрузить категории</span>}
    </label>;
}