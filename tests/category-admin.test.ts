import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), origin: vi.fn(), category: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() }, product: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() } }));
vi.mock('@/lib/auth/authorization', () => ({ getAuthorization: mocks.auth, requireSameOrigin: mocks.origin }));
vi.mock('@/lib/prisma', () => ({ prisma: { productCategory: mocks.category, product: mocks.product } }));
import { GET, POST } from '@/app/api/admin/categories/route';
import { PATCH } from '@/app/api/admin/categories/[id]/route';
import { PATCH as patchProduct } from '@/app/api/admin/products/[id]/route';

const request = (body: unknown, method = 'POST') => new NextRequest('https://shop.example/api/admin/categories', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const context = { params: Promise.resolve({ id: 'id' }) };
beforeEach(() => { vi.resetAllMocks(); mocks.auth.mockResolvedValue({ ok: true, user: { role: 'ADMIN' } }); mocks.origin.mockReturnValue(true); });

describe('admin categories', () => {
    it('denies non-admins and cross-origin mutations', async () => {
        mocks.auth.mockResolvedValueOnce({ ok: true, user: { role: 'USER' } });
        expect((await GET()).status).toBe(403);
        mocks.origin.mockReturnValue(false);
        expect((await POST(request({ name: 'Test', slug: 'test' }))).status).toBe(403);
        expect(mocks.category.create).not.toHaveBeenCalled();
    });
    it('validates input and handles duplicate slugs', async () => {
        expect((await POST(request({ name: '', slug: 'Bad slug' }))).status).toBe(400);
        mocks.category.create.mockRejectedValue({ code: 'P2002' });
        expect((await POST(request({ name: 'Test', slug: 'test' }))).status).toBe(409);
    });
    it('creates and hides categories', async () => {
        mocks.category.create.mockResolvedValue({ id: 'id' });
        expect((await POST(request({ name: ' Test ', slug: 'test' }))).status).toBe(200);
        expect(mocks.category.create).toHaveBeenCalledWith({ data: { name: 'Test', slug: 'test' } });
        mocks.category.update.mockResolvedValue({ id: 'id', isActive: false });
        expect((await PATCH(request({ isActive: false }, 'PATCH'), context)).status).toBe(200);
        expect(mocks.category.update).toHaveBeenCalledWith({ where: { id: 'id' }, data: { isActive: false } });
    });
    it('rejects assigning unavailable categories and permits clearing', async () => {
        mocks.product.findUnique.mockResolvedValue({ productCategoryId: 'old', images: [] });
        mocks.category.findFirst.mockResolvedValue(null);
        expect((await patchProduct(request({ productCategoryId: 'missing' }, 'PATCH'), context)).status).toBe(400);
        expect(mocks.product.update).not.toHaveBeenCalled();
        mocks.product.update.mockResolvedValue({});
        expect((await patchProduct(request({ productCategoryId: null }, 'PATCH'), context)).status).toBe(200);
        expect(mocks.product.update).toHaveBeenCalledWith(expect.objectContaining({ data: { productCategoryId: null } }));
    });
});