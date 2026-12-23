"use client";

import { ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useCartStore } from "@/lib/store/cartStore";
import type { CommerceVariant } from "@/lib/commerce/read";
import { firstProductImage, type CartProduct } from "./product-types";

export default function AddToCartSection({ product, variants }: { product: CartProduct & { inStock: boolean }; variants: CommerceVariant[] }) {
    const addItem = useCartStore((s) => s.addItem);
    const [selectedId, setSelectedId] = useState(variants.find((v) => v.isDefault && v.kind === "FIXED")?.id ?? variants.find((v) => v.kind === "FIXED")?.id ?? "");
    const selected = variants.find((v) => v.id === selectedId);

    const handleAdd = () => {
        if (!product.inStock || !selected || selected.kind !== "FIXED" || selected.availability !== "IN_STOCK" || selected.priceKgs <= 0) return;
        // Безопасное извлечение картинки
        const firstImage = firstProductImage(product.images)?.src || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect width='200' height='200' fill='%23f4f7f5'/%3E%3C/svg%3E";

        addItem({
            id: product.id,
            slug: product.slug,
            name: `${product.name} — ${selected.name}`,
            price: selected.priceKgs,
            quantity: 1,
            image: firstImage,
            variantId: selected.id,
            sku: selected.sku,
        });

        // Вместо стандартного алерта — приятное уведомление
        alert(`✅ ${product.name} добавлен в корзину!`);
    };

    return (
        <div>
        {variants.length > 0 ? <label className="block mb-4">Вариант
            <select className="block w-full rounded-xl border p-3 mt-2" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name} — {variant.priceKgs.toLocaleString("ru-RU")} сом — {variant.availability === "IN_STOCK" ? "в наличии" : variant.availability === "PREORDER" ? "под заказ" : "нет в наличии"}</option>)}
            </select>
        </label> : <p className="mb-4">Варианты и наличие уточняются.</p>}
        {selected?.kind === "CONFIGURABLE_BUNDLE" && <p className="mb-4">Выбор состава набора пока недоступен.</p>}
        <button
            onClick={handleAdd}
            disabled={!product.inStock || !selected || selected.kind !== "FIXED" || selected.availability !== "IN_STOCK" || selected.priceKgs <= 0}
            className="w-full bg-[#21AA57] text-white py-5 rounded-2xl font-black text-xl flex items-center justify-center gap-3 hover:bg-[#1d914a] transition-all active:scale-95 shadow-xl shadow-[#21AA57]/20 disabled:opacity-50"
        >
            <ShoppingCart className="w-6 h-6" />
            Добавить в корзину
        </button>
        </div>
    );
}