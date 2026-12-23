import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';

const schema = z.object({
    id: z.string().min(1).optional(),
    sku: z.string().trim().min(1).max(200),
    name: z.string().trim().min(1).max(500),
    unitLabel: z.string().trim().min(1).max(200),
    unitsPerPack: z.number().int().positive().max(2147483647),
    priceKgs: z.number().int().positive().max(2147483647),
    availability: z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'PREORDER']),
    isActive: z.boolean(),
}).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const response = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
    try {
        const authorization = await getAuthorization();
        if (!authorization.ok) return response({ error: 'Доступ запрещен' }, authorization.status);
        if (authorization.user.role !== 'ADMIN' || !requireSameOrigin(request)) return response({ error: 'Доступ запрещен' }, 403);
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return response({ error: 'Некорректные данные варианта' }, 400);
        const { id: productId } = await params;
        const { id, ...data } = parsed.data;
        if (!(await prisma.product.findUnique({ where: { id: productId }, select: { id: true } }))) return response({ error: 'Товар не найден' }, 404);
        if (id) {
            const result = await prisma.productVariant.updateMany({ where: { id, productId, kind: 'FIXED' }, data });
            if (!result.count) return response({ error: 'Вариант не найден' }, 404);
        } else {
            await prisma.productVariant.create({ data: { ...data, productId, kind: 'FIXED' } });
        }
        return response({ success: true }, 200);
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return response({ error: 'SKU уже используется' }, 409);
        return response({ error: 'Ошибка сервера' }, 500);
    }
}