'use client';

import { useEffect, useState } from 'react';

type Brand = { id: string; name: string; isActive: boolean };

export default function BrandSelect({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [error, setError] = useState(false);
    useEffect(() => {
        fetch('/api/admin/products/brands').then(response => {
            if (!response.ok) throw new Error();
            return response.json();
        }).then(data => setBrands(data.brands)).catch(() => setError(true));
    }, []);
    return <label>Бренд
        <select className="block w-full border p-2" value={value ?? ''} onChange={event => onChange(event.target.value || null)}>
            <option value="">Без бренда</option>
            {brands.filter(brand => brand.isActive || brand.id === value).map(brand => <option key={brand.id} value={brand.id}>{brand.name}{!brand.isActive ? ' (скрыт)' : ''}</option>)}
        </select>
        {error && <span role="alert">Не удалось загрузить бренды</span>}
    </label>;
}