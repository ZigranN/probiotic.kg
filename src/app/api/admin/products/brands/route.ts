import { NextResponse } from 'next/server';
import { getAuthorization } from '@/lib/auth/authorization';
import { prisma } from '@/lib/prisma';

export async function GET() {
    const response = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
    try {
        const authorization = await getAuthorization();
        if (!authorization.ok) return response({ error: 'Доступ запрещен' }, authorization.status);
        if (authorization.user.role !== 'ADMIN') return response({ error: 'Доступ запрещен' }, 403);
        const brands = await prisma.brand.findMany({ select: { id: true, name: true, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
        return response({ brands }, 200);
    } catch {
        return response({ error: 'Ошибка сервера' }, 500);
    }
}