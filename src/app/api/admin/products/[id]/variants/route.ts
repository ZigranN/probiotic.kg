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
    flavor: z.string().trim().max(200).nullable().optional(),
    packagingType: z.string().trim().max(200).nullable().optional(),
    isDefault: z.boolean().optional(),
    sortOrder: z.number().int().min(-2147483648).max(2147483647).optional(),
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
        const status = await prisma.$transaction(async tx => {
            const products = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE`;
            if (!products.length) return 404;
            if (id && !await tx.productVariant.findFirst({ where: { id, productId, kind: 'FIXED' }, select: { id: true } })) return 404;
            if (data.isDefault) await tx.productVariant.updateMany({ where: { productId, isDefault: true }, data: { isDefault: false } });
            if (id) await tx.productVariant.updateMany({ where: { id, productId, kind: 'FIXED' }, data });
            else await tx.productVariant.create({ data: { ...data, productId, kind: 'FIXED' } });
            return 200;
        });
        if (status === 404) return response({ error: id ? 'Товар или вариант не найден' : 'Товар не найден' }, 404);
        return response({ success: true }, 200);
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return response({ error: 'SKU уже используется' }, 409);
        return response({ error: 'Ошибка сервера' }, 500);
    }
}