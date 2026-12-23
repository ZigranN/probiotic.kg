import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ authorization: vi.fn(), origin: vi.fn(), product: { findUnique: vi.fn() }, productVariant: { create: vi.fn(), updateMany: vi.fn() } }));
vi.mock('@/lib/auth/authorization', () => ({ getAuthorization: mocks.authorization, requireSameOrigin: mocks.origin }));
vi.mock('@/lib/prisma', () => ({ prisma: { product: mocks.product, productVariant: mocks.productVariant } }));
import { POST } from '@/app/api/admin/products/[id]/variants/route';

const payload = { sku: 'TEST', name: 'Test', unitLabel: 'шт', unitsPerPack: 1, priceKgs: 100, availability: 'IN_STOCK', isActive: true };
const request = (body: object) => new NextRequest('https://shop.example/api/admin/products/p/variants', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const context = { params: Promise.resolve({ id: 'p' }) };
beforeEach(() => { vi.resetAllMocks(); mocks.authorization.mockResolvedValue({ ok: true, user: { id: 'a', role: 'ADMIN' } }); mocks.origin.mockReturnValue(true); mocks.product.findUnique.mockResolvedValue({ id: 'p' }); });
describe('admin variant mutations', () => {
    it('rejects unauthorized users before writes', async () => {
        mocks.authorization.mockResolvedValue({ ok: true, user: { id: 'u', role: 'USER' } });
        expect((await POST(request(payload), context)).status).toBe(403);
        expect(mocks.productVariant.create).not.toHaveBeenCalled();
    });
    it('rejects invalid quantities and prices', async () => {
        expect((await POST(request({ ...payload, unitsPerPack: 0 }), context)).status).toBe(400);
        expect((await POST(request({ ...payload, priceKgs: 0 }), context)).status).toBe(400);
        expect(mocks.productVariant.create).not.toHaveBeenCalled();
    });
    it('creates a fixed variant', async () => {
        expect((await POST(request(payload), context)).status).toBe(200);
        expect(mocks.productVariant.create).toHaveBeenCalledWith({ data: { ...payload, productId: 'p', kind: 'FIXED' } });
    });
    it('limits updates to the product and fixed variants', async () => {
        mocks.productVariant.updateMany.mockResolvedValue({ count: 1 });
        expect((await POST(request({ ...payload, id: 'v', isActive: false }), context)).status).toBe(200);
        expect(mocks.productVariant.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'v', productId: 'p', kind: 'FIXED' }, data: expect.objectContaining({ isActive: false }) }));
    });
});