import { NextRequest, NextResponse } from 'next/server';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';
import { prisma } from '@/lib/prisma';
import { categorySchema } from './validation';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET() {
    const auth = await getAuthorization();
    if (!auth.ok || auth.user.role !== 'ADMIN') return json({ success: false, error: 'Доступ запрещен' }, auth.ok ? 403 : auth.status);
    try {
        const categories = await prisma.productCategory.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
        return json({ success: true, categories });
    } catch { return json({ success: false, error: 'Ошибка сервера' }, 500); }
}

export async function POST(req: NextRequest) {
    const auth = await getAuthorization();
    if (!auth.ok || auth.user.role !== 'ADMIN') return json({ success: false, error: 'Доступ запрещен' }, auth.ok ? 403 : auth.status);
    if (!requireSameOrigin(req)) return json({ success: false, error: 'Доступ запрещен' }, 403);
    const parsed = categorySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ success: false, error: 'Некорректные данные категории' }, 400);
    try {
        const category = await prisma.productCategory.create({ data: parsed.data });
        return json({ success: true, category });
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') return json({ success: false, error: 'Slug уже занят' }, 409);
        return json({ success: false, error: 'Ошибка сервера' }, 500);
    }
}