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
        if (body.data.images.length > 4) {
            return privateJson({ success: false, error: 'Допускается не более четырёх изображений' }, { status: 400 });
        }
        if (body.data.productCategoryId && !await prisma.productCategory.findFirst({ where: { id: body.data.productCategoryId, isActive: true }, select: { id: true } })) {
            return privateJson({ success: false, error: 'Категория недоступна' }, { status: 400 });
        }
        if (body.data.brandId && !await prisma.brand.findFirst({ where: { id: body.data.brandId, isActive: true }, select: { id: true } })) {
            return privateJson({ success: false, error: 'Бренд недоступен' }, { status: 400 });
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
                productCategoryId: body.data.productCategoryId ?? null,
                brandId: body.data.brandId ?? null,
                sortOrder: body.data.sortOrder ?? 0,
                heroTag: heroTag || null,
                form: form || null,
                packInfo: packInfo || null,
                description,
                subtitle: body.data.subtitle ?? null,
                composition: body.data.composition ?? null,
                seoTitle: body.data.seoTitle ?? null,
                seoDescription: body.data.seoDescription ?? null,
                relatedSlugs: body.data.relatedSlugs ?? Prisma.DbNull,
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
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return privateJson({ success: false, error: 'Товар с таким slug уже существует' }, { status: 409 });
        console.error('Ошибка создания товара');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}
