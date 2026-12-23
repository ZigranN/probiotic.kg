import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { product: db } }));
import { POST } from '@/app/api/cart/validate/route';

const variant = { id: 'v', sku: 'SKU', name: 'Pack', priceKgs: 200, kind: 'FIXED', availability: 'IN_STOCK', isActive: true };
const product = { id: 'p', slug: 'product', name: 'Product', priceKgs: 100, inStock: true, saleVariants: [variant] };
const request = (quantity = 2, variantId = 'v') => new Request('http://localhost/api/cart/validate', { method: 'POST', body: JSON.stringify({ items: [{ slug: 'product', variantId, quantity }] }) });
beforeEach(() => { db.findMany.mockReset(); db.findMany.mockResolvedValue([product]); });
describe('cart validation against current catalog', () => {
    it('uses the database price and recalculates totals', async () => {
        const response = await POST(request());
        expect(await response.json()).toMatchObject({ total: 400, items: [{ price: 200, sku: 'SKU' }] });
        expect(db.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ isActive: true }) }));
    });
    it('rejects unavailable and foreign variants', async () => {
        db.findMany.mockResolvedValueOnce([{ ...product, saleVariants: [{ ...variant, availability: 'OUT_OF_STOCK' }] }]);
        expect((await POST(request())).status).toBe(409);
        expect((await POST(request(1, 'other'))).status).toBe(409);
    });
    it('rejects invalid quantities and unavailable databases', async () => {
        expect((await POST(request(0))).status).toBe(400);
        db.findMany.mockRejectedValueOnce(new Error('database'));
        expect((await POST(request())).status).toBe(503);
    });
});