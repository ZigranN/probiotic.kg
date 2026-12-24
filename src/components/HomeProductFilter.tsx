"use client";

import { useState, type ReactNode } from "react";

type Item = { id: string; categoryId: string | null; content: ReactNode };
type Category = { id: string; name: string };

export default function HomeProductFilter({ items, categories }: { items: Item[]; categories: Category[] }) {
    const [selected, setSelected] = useState<string | null>(null);
    return <>
        {categories.length > 0 && <div aria-label="Категории товаров" className="mb-6 flex flex-wrap gap-2">
            <button type="button" aria-pressed={selected === null} onClick={() => setSelected(null)} className="min-h-11 rounded-full border border-[#64836A] px-4 text-sm aria-pressed:bg-[#124536] aria-pressed:text-white">Все товары</button>
            {categories.map(category => <button key={category.id} type="button" aria-pressed={selected === category.id} onClick={() => setSelected(category.id)} className="min-h-11 rounded-full border border-[#64836A] px-4 text-sm aria-pressed:bg-[#124536] aria-pressed:text-white">{category.name}</button>)}
        </div>}
        <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {items.map(item => <div key={item.id} hidden={selected !== null && selected !== item.categoryId}>{item.content}</div>)}
        </div>
    </>;
}