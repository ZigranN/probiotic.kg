import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), origin: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/auth/authorization', () => ({ getAuthorization: mocks.auth, requireSameOrigin: mocks.origin }));
vi.mock('@vercel/blob', async (importOriginal) => ({ ...await importOriginal<typeof import('@vercel/blob')>(), put: mocks.put }));
import { POST } from '@/app/api/upload/route';
import { BlobAccessError, BlobError } from '@vercel/blob';

function request(bytes: Uint8Array, type = 'image/png') {
    const form = new FormData();
    form.append('file', new Blob([bytes as BlobPart], { type }), 'test.png');
    return new NextRequest('http://localhost/api/upload', { method: 'POST', body: form });
}
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
beforeEach(() => { mocks.auth.mockReset(); mocks.origin.mockReset(); mocks.put.mockReset(); mocks.auth.mockResolvedValue({ ok: true, user: { role: 'ADMIN' } }); mocks.origin.mockReturnValue(true); vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test-token'); });
afterEach(() => vi.unstubAllEnvs());
describe('admin image upload', () => {
    it('rejects unauthorized users before upload', async () => { mocks.auth.mockResolvedValue({ ok: false, status: 401 }); expect((await POST(request(png))).status).toBe(401); expect(mocks.put).not.toHaveBeenCalled(); });
    it('rejects invalid signatures', async () => { expect((await POST(request(new Uint8Array([1, 2])))).status).toBe(400); expect(mocks.put).not.toHaveBeenCalled(); });
    it('rejects oversized files', async () => { expect((await POST(request(new Uint8Array(4 * 1024 * 1024 + 1)))).status).toBe(400); expect(mocks.put).not.toHaveBeenCalled(); });
    it('reports absent storage configuration', async () => { vi.stubEnv('BLOB_READ_WRITE_TOKEN', ''); expect((await POST(request(png))).status).toBe(503); expect(mocks.put).not.toHaveBeenCalled(); });
    it('uploads validated files to Blob', async () => { mocks.put.mockResolvedValue({ url: 'https://example.public.blob.vercel-storage.com/products/test.png' }); const res = await POST(request(png)); expect(res.status).toBe(200); expect(mocks.put).toHaveBeenCalledWith(expect.stringMatching(/^products\/.+\.png$/), expect.any(Buffer), expect.objectContaining({ access: 'public', contentType: 'image/png' })); });
    it.each([
        [new BlobAccessError(), 'Blob access denied'],
        [new BlobError('public access is incompatible with private store'), 'access-mode mismatch'],
        [new Error('provider failure secret-example'), 'Blob provider failure'],
    ])('sanitizes provider failures', async (error, category) => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.put.mockRejectedValue(error);
        const res = await POST(request(png));
        expect(res.status).toBe(503);
        expect(JSON.stringify(await res.json())).not.toContain('secret-example');
        expect(log).toHaveBeenCalledWith(expect.stringContaining(category));
        expect(JSON.stringify(log.mock.calls)).not.toContain('secret-example');
        log.mockRestore();
    });
});