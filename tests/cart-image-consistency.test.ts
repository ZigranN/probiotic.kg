import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { product: mocks } }));
import { POST } from '@/app/api/cart/validate/route';
import { useCartStore } from '@/lib/store/cartStore';

beforeEach(() => { mocks.findMany.mockReset(); useCartStore.setState({ items: [] }); });

describe('cart image consistency', () => {
    it('returns the saved primary image for each validated variant and clears empty galleries', async () => {
        mocks.findMany.mockResolvedValue([
            { slug: 'one', name: 'One', priceKgs: 100, inStock: true, images: [{ src: '/new.jpg', alt: 'New' }], saleVariants: [{ id: 'a', sku: 'A', name: 'A', priceKgs: 100, isActive: true, kind: 'FIXED', availability: 'IN_STOCK' }] },
            { slug: 'two', name: 'Two', priceKgs: 200, inStock: true, images: [], saleVariants: [] },
        ]);
        const request = new Request('http://localhost/api/cart/validate', { method: 'POST', body: JSON.stringify({ items: [{ slug: 'one', variantId: 'a', quantity: 3 }, { slug: 'two', quantity: 2 }] }) });
        const response = await POST(request);
        expect(response.status).toBe(200);
        const result = await response.json();
        expect(result.items.map((item: { image: string | null }) => item.image)).toEqual(['/new.jpg', null]);
        expect(result.items.map((item: { quantity: number }) => item.quantity)).toEqual([3, 2]);
    });

    it('refreshes only matching variant images without changing cart identity or quantities', () => {
        const items = [
            { id: 'p', slug: 'one', variantId: 'a', sku: 'A', name: 'A', image: '/old.jpg', price: 100, quantity: 3 },
            { id: 'p', slug: 'one', variantId: 'b', sku: 'B', name: 'B', image: '/old.jpg', price: 200, quantity: 2 },
        ];
        useCartStore.setState({ items });
        useCartStore.getState().refreshImages([{ slug: 'one', variantId: 'a', image: '/new.jpg' }, { slug: 'one', variantId: 'b', image: null }]);
        expect(useCartStore.getState().items).toEqual([{ ...items[0], image: '/new.jpg' }, { ...items[1], image: '' }]);
    });

    it('uses the first recognized legacy image and rejects unavailable variants', async () => {
        const product = { slug: 'one', name: 'One', priceKgs: 100, inStock: true, images: [null, '/legacy.jpg', { src: '/second.jpg' }], saleVariants: [] };
        mocks.findMany.mockResolvedValue([product]);
        const request = (variantId?: string) => new Request('http://localhost/api/cart/validate', { method: 'POST', body: JSON.stringify({ items: [{ slug: 'one', variantId, quantity: 1 }] }) });
        const response = await POST(request());
        expect((await response.json()).items[0].image).toBe('/legacy.jpg');
        expect((await POST(request('missing'))).status).toBe(409);
    });

    it('does not modify unmatched items', () => {
        const item = { id: 'p', slug: 'one', variantId: 'b', name: 'B', image: '/old.jpg', price: 200, quantity: 2 };
        useCartStore.setState({ items: [item] });
        useCartStore.getState().refreshImages([{ slug: 'one', variantId: 'a', image: '/new.jpg' }]);
        expect(useCartStore.getState().items).toEqual([item]);
    });
});