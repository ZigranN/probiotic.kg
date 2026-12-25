import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CartItem {
    id: string;
    slug: string;
    name: string;
    price: number;
    image: string;
    quantity: number;
    variantId?: string;
    sku?: string;
}

export const cartItemKey = (item: CartItem) => item.variantId ? `${item.slug}:${item.variantId}` : item.slug;

interface CartState {
    items: CartItem[];
    addItem: (item: CartItem) => void;
    removeItem: (slug: string) => void;
    updateQty: (slug: string, delta: number) => void;
    refreshImages: (items: { slug: string; variantId?: string; image: string | null }[]) => void;
    clearCart: () => void;
    getTotalPrice: () => number;
    getTotalItems: () => number;
}

export const useCartStore = create<CartState>()(
    persist(
        (set, get) => ({
            items: [],
            addItem: (item) => set((state) => {
                if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) return state;
                const existing = state.items.find((i) => cartItemKey(i) === cartItemKey(item));
                if (existing) {
                    return { items: state.items.map((i) => cartItemKey(i) === cartItemKey(item) ? { ...item, quantity: Math.min(100, i.quantity + item.quantity) } : i) };
                }
                return { items: [...state.items, item] };
            }),
            removeItem: (slug) => set((state) => ({ items: state.items.filter((i) => cartItemKey(i) !== slug) })),
            updateQty: (slug, delta) => set((state) => ({
                items: state.items.map((i) => cartItemKey(i) === slug && Number.isSafeInteger(delta) ? { ...i, quantity: Math.min(100, Math.max(1, i.quantity + delta)) } : i)
            })),
            refreshImages: (items) => set((state) => ({
                items: state.items.map((item) => {
                    const match = items.find((updated) => updated.slug === item.slug && updated.variantId === item.variantId);
                    return match ? { ...item, image: match.image ?? '' } : item;
                }),
            })),
            clearCart: () => set({ items: [] }),
            getTotalPrice: () => get().items.reduce((acc, i) => acc + i.price * i.quantity, 0),
            getTotalItems: () => get().items.reduce((acc, i) => acc + i.quantity, 0),
        }),
        { name: 'energymax-storage' }
    )
);