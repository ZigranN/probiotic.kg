import { NextRequest, NextResponse } from 'next/server';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';
import { prisma } from '@/lib/prisma';
import { categoryUpdateSchema } from '../validation';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const auth = await getAuthorization();
    if (!auth.ok || auth.user.role !== 'ADMIN') return json({ success: false, error: 'Доступ запрещен' }, auth.ok ? 403 : auth.status);
    if (!requireSameOrigin(req)) return json({ success: false, error: 'Доступ запрещен' }, 403);
    const parsed = categoryUpdateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ success: false, error: 'Некорректные данные категории' }, 400);
    try {
        const { id } = await params;
        const category = await prisma.productCategory.update({ where: { id }, data: parsed.data });
        return json({ success: true, category });
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error) {
            if (error.code === 'P2002') return json({ success: false, error: 'Slug уже занят' }, 409);
            if (error.code === 'P2025') return json({ success: false, error: 'Категория не найдена' }, 404);
        }
        return json({ success: false, error: 'Ошибка сервера' }, 500);
    }
}