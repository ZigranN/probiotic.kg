"use client";

import { ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useCartStore } from "@/lib/store/cartStore";
import type { CommerceVariant } from "@/lib/commerce/read";
import { firstProductImage, type CartProduct } from "./product-types";

export default function AddToCartSection({ product, variants }: { product: CartProduct & { inStock: boolean }; variants: CommerceVariant[] }) {
    const addItem = useCartStore((s) => s.addItem);
    const [selectedId, setSelectedId] = useState(variants.find((v) => v.isDefault && v.kind === "FIXED" && v.availability === "IN_STOCK" && v.priceKgs > 0)?.id ?? variants.find((v) => v.kind === "FIXED" && v.availability === "IN_STOCK" && v.priceKgs > 0)?.id ?? "");
    const [quantity, setQuantity] = useState("1");
    const selected = variants.find((v) => v.id === selectedId);
    const count = Number(quantity);
    const validQuantity = Number.isSafeInteger(count) && count >= 1 && count <= 100;

    const handleAdd = () => {
        if (!product.inStock || !selected || selected.kind !== "FIXED" || selected.availability !== "IN_STOCK" || selected.priceKgs <= 0 || !validQuantity) return;
        // Безопасное извлечение картинки
        const firstImage = firstProductImage(product.images)?.src || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect width='200' height='200' fill='%23f4f7f5'/%3E%3C/svg%3E";

        addItem({
            id: product.id,
            slug: product.slug,
            name: `${product.name} — ${selected.name}`,
            price: selected.priceKgs,
            quantity: count,
            image: firstImage,
            variantId: selected.id,
            sku: selected.sku,
        });

        // Вместо стандартного алерта — приятное уведомление
        alert(`✅ ${product.name} добавлен в корзину!`);
    };

    return (
        <div>
        <p className="mb-4 text-3xl font-black text-[#21AA57]" aria-live="polite">
            {selected && selected.priceKgs > 0 ? `${selected.priceKgs.toLocaleString("ru-RU")} сом` : "Цена уточняется"}
        </p>
        {variants.length > 0 ? <label className="block mb-4">Вариант
            <select className="mt-2 block min-h-12 w-full rounded-xl border border-[#d7e0d7] bg-white p-3 text-[#202B27]" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                {!selectedId && <option value="">Нет доступных вариантов</option>}
                {variants.map((variant) => <option key={variant.id} value={variant.id} disabled={variant.kind !== "FIXED" || variant.availability !== "IN_STOCK" || variant.priceKgs <= 0}>{variant.name} — {variant.unitsPerPack} {variant.unitLabel} — {variant.priceKgs > 0 ? `${variant.priceKgs.toLocaleString("ru-RU")} сом` : "цена уточняется"} — {!product.inStock || variant.availability === "OUT_OF_STOCK" ? "нет в наличии" : variant.availability === "PREORDER" ? "под заказ" : variant.priceKgs <= 0 ? "недоступен" : "в наличии"}</option>)}
            </select>
        </label> : <p className="mb-4">Варианты и наличие уточняются.</p>}
        {selected?.kind === "CONFIGURABLE_BUNDLE" && <p className="mb-4">Выбор состава набора пока недоступен.</p>}
        <label className="block mb-4">Количество упаковок
            <input className="mt-2 block min-h-12 w-full rounded-xl border border-[#d7e0d7] bg-white p-3 text-[#202B27]" type="number" min="1" max="100" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <button
            onClick={handleAdd}
            disabled={!product.inStock || !selected || selected.kind !== "FIXED" || selected.availability !== "IN_STOCK" || selected.priceKgs <= 0 || !validQuantity}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#123D32] px-5 py-4 text-base font-bold text-white transition-colors hover:bg-[#205b49] disabled:opacity-50"
        >
            <ShoppingCart className="w-6 h-6" />
            Добавить в корзину
        </button>
        </div>
    );
}