import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';
import { Prisma } from '@prisma/client';
import { productSchema } from './validation';

function privateJson(body: unknown, init?: ResponseInit) {
    return NextResponse.json(body, { ...init, headers: { 'Cache-Control': 'private, no-store' } });
}

// GET /api/admin/products - получить все товары (для админки)
export async function GET(req: NextRequest) {
    try {
        const authorization = await getAuthorization();

        // Проверка: только админы могут получать список товаров
        if (!authorization.ok || authorization.user.role !== 'ADMIN') {
            return privateJson(
                { success: false, error: 'Доступ запрещен' },
                { status: authorization.ok ? 403 : authorization.status }
            );
        }

        const products = await prisma.product.findMany({
            orderBy: {
                createdAt: 'desc',
            },
        });

        return privateJson({ success: true, products });
    } catch {
        console.error('Ошибка получения товаров');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}

// POST /api/admin/products - создать новый товар
export async function POST(req: NextRequest) {
    try {
        const authorization = await getAuthorization();

        if (!authorization.ok || authorization.user.role !== 'ADMIN') {
            return privateJson(
                { success: false, error: 'Доступ запрещен' },
                { status: authorization.ok ? 403 : authorization.status }
            );
        }

        if (!requireSameOrigin(req)) {
            return privateJson({ success: false, error: 'Доступ запрещен' }, { status: 403 });
        }

        const body = productSchema.safeParse(await req.json().catch(() => null));
        if (!body.success) {
            return privateJson({ success: false, error: 'Некорректные данные товара' }, { status: 400 });
        }
        const {
            slug,
            name,
            category,
            heroTag,
            form,
            packInfo,
            description,
            oldPriceKgs,
            priceKgs,
            inStock,
            shortBenefits,
            forWhom,
            keyNotes,
            howToUse,
            cautions,
            storage,
            images,
        } = body.data;

        // Проверяем уникальность slug
        const existingProduct = await prisma.product.findUnique({
            where: { slug },
        });

        if (existingProduct) {
            return privateJson(
                { success: false, error: 'Товар с таким slug уже существует' },
                { status: 400 }
            );
        }

        const product = await prisma.product.create({
            data: {
                slug,
                name,
                category,
                heroTag: heroTag || null,
                form: form || null,
                packInfo: packInfo || null,
                description,
                oldPriceKgs: oldPriceKgs ?? null,
                priceKgs,
                inStock: inStock !== undefined ? inStock : true,
                isActive: body.data.isActive ?? true,
                isFeatured: body.data.isFeatured ?? false,
                shortBenefits: shortBenefits,
                forWhom: forWhom ?? Prisma.DbNull,
                keyNotes: keyNotes ?? Prisma.DbNull,
                howToUse: howToUse ?? Prisma.DbNull,
                cautions: cautions ?? Prisma.DbNull,
                storage: storage ?? Prisma.DbNull,
                images: images,
            },
        });

        return privateJson({
            success: true,
            product,
        });
    } catch {
        console.error('Ошибка создания товара');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}
