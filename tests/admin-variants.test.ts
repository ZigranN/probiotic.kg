import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ authorization: vi.fn(), origin: vi.fn(), transaction: vi.fn(), queryRaw: vi.fn(), productVariant: { create: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() } }));
vi.mock('@/lib/auth/authorization', () => ({ getAuthorization: mocks.authorization, requireSameOrigin: mocks.origin }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: mocks.transaction } }));
import { POST } from '@/app/api/admin/products/[id]/variants/route';

const payload = { sku: 'TEST', name: 'Test', unitLabel: 'шт', unitsPerPack: 1, priceKgs: 100, availability: 'IN_STOCK', isActive: true };
const request = (body: object) => new NextRequest('https://shop.example/api/admin/products/p/variants', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const context = { params: Promise.resolve({ id: 'p' }) };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.authorization.mockResolvedValue({ ok: true, user: { id: 'a', role: 'ADMIN' } });
    mocks.origin.mockReturnValue(true);
    mocks.transaction.mockImplementation(callback => callback({ $queryRaw: mocks.queryRaw, productVariant: mocks.productVariant }));
    mocks.queryRaw.mockResolvedValue([{ id: 'p' }]);
    mocks.productVariant.findFirst.mockResolvedValue({ id: 'v' });
});
describe('admin variant mutations', () => {
    it('rejects unauthorized users before writes', async () => {
        mocks.authorization.mockResolvedValue({ ok: true, user: { id: 'u', role: 'USER' } });
        expect((await POST(request(payload), context)).status).toBe(403);
        expect(mocks.productVariant.create).not.toHaveBeenCalled();
    });
    it('rejects cross-origin requests before starting a transaction', async () => {
        mocks.origin.mockReturnValue(false);
        expect((await POST(request(payload), context)).status).toBe(403);
        expect(mocks.transaction).not.toHaveBeenCalled();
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
    it('clears the previous default before creating a new default', async () => {
        expect((await POST(request({ ...payload, isDefault: true }), context)).status).toBe(200);
        expect(mocks.productVariant.updateMany).toHaveBeenCalledWith({ where: { productId: 'p', isDefault: true }, data: { isDefault: false } });
        expect(mocks.productVariant.create).toHaveBeenCalledWith({ data: { ...payload, isDefault: true, productId: 'p', kind: 'FIXED' } });
        expect(mocks.productVariant.updateMany.mock.invocationCallOrder[0]).toBeLessThan(mocks.productVariant.create.mock.invocationCallOrder[0]);
    });
    it('clears the previous default before updating a fixed variant', async () => {
        expect((await POST(request({ ...payload, id: 'v', isDefault: true }), context)).status).toBe(200);
        expect(mocks.productVariant.updateMany).toHaveBeenNthCalledWith(1, { where: { productId: 'p', isDefault: true }, data: { isDefault: false } });
        expect(mocks.productVariant.updateMany).toHaveBeenNthCalledWith(2, { where: { id: 'v', productId: 'p', kind: 'FIXED' }, data: { ...payload, isDefault: true } });
    });
    it('does not clear defaults or write when the variant does not belong to the product', async () => {
        mocks.productVariant.findFirst.mockResolvedValue(null);
        expect((await POST(request({ ...payload, id: 'foreign', isDefault: true }), context)).status).toBe(404);
        expect(mocks.productVariant.findFirst).toHaveBeenCalledWith({ where: { id: 'foreign', productId: 'p', kind: 'FIXED' }, select: { id: true } });
        expect(mocks.productVariant.updateMany).not.toHaveBeenCalled();
        expect(mocks.productVariant.create).not.toHaveBeenCalled();
    });
    it('does not write when the product does not exist', async () => {
        mocks.queryRaw.mockResolvedValue([]);
        expect((await POST(request({ ...payload, isDefault: true }), context)).status).toBe(404);
        expect(mocks.productVariant.updateMany).not.toHaveBeenCalled();
        expect(mocks.productVariant.create).not.toHaveBeenCalled();
    });
});