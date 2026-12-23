import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }));
vi.mock('@/lib/auth/authorization', () => ({ getAuthorization: async () => ({ ok: true, user: { role: 'ADMIN' } }), requireSameOrigin: () => true }));
vi.mock('@/lib/prisma', () => ({ prisma: { product: mocks } }));
import { PATCH } from '@/app/api/admin/products/[id]/route';

beforeEach(() => { mocks.findUnique.mockReset(); mocks.update.mockReset(); mocks.findUnique.mockResolvedValue({ id: 'p' }); mocks.update.mockResolvedValue({ id: 'p' }); });
describe('product image persistence', () => {
    it('updates content without writing images, prices or variants', async () => {
        const request = new NextRequest('http://localhost/api/admin/products/p', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ composition: '', howToUse: [], seoTitle: 'Title' }) });
        expect((await PATCH(request, { params: Promise.resolve({ id: 'p' }) })).status).toBe(200);
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'p' }, data: { composition: '', howToUse: [], seoTitle: 'Title' } });
    });
    it.each([
        [[{ src: '/replacement.jpg', alt: 'Primary' }, { src: '/old.jpg', alt: 'Second' }]],
        [[]],
    ])('saves the supplied gallery without overwriting unrelated fields', async (images) => {
        const request = new NextRequest('http://localhost/api/admin/products/p', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images }) });
        expect((await PATCH(request, { params: Promise.resolve({ id: 'p' }) })).status).toBe(200);
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'p' }, data: { images } });
    });
    it.each([[5, 5, 200], [5, 4, 200], [5, 6, 400], [4, 5, 400]])('handles legacy gallery size %i to %i', async (previous, next, status) => {
        const images = Array.from({ length: next }, (_, i) => ({ src: `/image-${i}.jpg`, alt: '' }));
        mocks.findUnique.mockResolvedValue({ id: 'p', images: Array(previous).fill({ src: '/old.jpg', alt: '' }) });
        const request = new NextRequest('http://localhost/api/admin/products/p', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images }) });
        expect((await PATCH(request, { params: Promise.resolve({ id: 'p' }) })).status).toBe(status);
        expect(mocks.update).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
    });
});