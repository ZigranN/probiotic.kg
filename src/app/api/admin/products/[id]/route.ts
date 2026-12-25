import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';
import { Prisma } from '@prisma/client';
import { productUpdateSchema } from '../validation';

function privateJson(body: unknown, init?: ResponseInit) {
    return NextResponse.json(body, { ...init, headers: { 'Cache-Control': 'private, no-store' } });
}

// GET /api/admin/products/[id] - получить один товар
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authorization = await getAuthorization();

        if (!authorization.ok || authorization.user.role !== 'ADMIN') {
            return privateJson(
                { success: false, error: 'Доступ запрещен' },
                { status: authorization.ok ? 403 : authorization.status }
            );
        }

        const { id } = await params;

        const product = await prisma.product.findUnique({
            where: { id },
            include: { saleVariants: { orderBy: { sortOrder: 'asc' } } },
        });

        if (!product) {
            return privateJson(
                { success: false, error: 'Товар не найден' },
                { status: 404 }
            );
        }

        return privateJson({ success: true, product });
    } catch {
        console.error('Ошибка получения товара');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}

// PATCH /api/admin/products/[id] - обновить товар
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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
        const { id } = await params;
        const parsed = productUpdateSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return privateJson({ success: false, error: 'Некорректные данные товара' }, { status: 400 });
        }
        const body = parsed.data;

        // Проверяем существование товара
        const existingProduct = await prisma.product.findUnique({
            where: { id },
        });

        if (!existingProduct) {
            return privateJson(
                { success: false, error: 'Товар не найден' },
                { status: 404 }
            );
        }

        if (body.productCategoryId && body.productCategoryId !== existingProduct.productCategoryId && !await prisma.productCategory.findFirst({ where: { id: body.productCategoryId, isActive: true }, select: { id: true } })) {
            return privateJson({ success: false, error: 'Категория недоступна' }, { status: 400 });
        }
        if (body.brandId && body.brandId !== existingProduct.brandId && !await prisma.brand.findFirst({ where: { id: body.brandId, isActive: true }, select: { id: true } })) {
            return privateJson({ success: false, error: 'Бренд недоступен' }, { status: 400 });
        }
        if (body.images && body.images.length > Math.max(4, Array.isArray(existingProduct.images) ? existingProduct.images.length : 0)) {
            return privateJson({ success: false, error: 'Нельзя увеличить галерею сверх допустимого размера' }, { status: 400 });
        }

        // Обновляем товар
        const product = await prisma.product.update({
            where: { id },
            data: {
                ...(body.slug && { slug: body.slug }),
                ...(body.name && { name: body.name }),
                ...(body.category && { category: body.category }),
                ...(body.productCategoryId !== undefined && { productCategoryId: body.productCategoryId }),
                ...(body.brandId !== undefined && { brandId: body.brandId }),
                ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
                ...(body.heroTag !== undefined && { heroTag: body.heroTag || null }),
                ...(body.form !== undefined && { form: body.form || null }),
                ...(body.packInfo !== undefined && { packInfo: body.packInfo || null }),
                ...(body.description && { description: body.description }),
                ...(body.subtitle !== undefined && { subtitle: body.subtitle }),
                ...(body.composition !== undefined && { composition: body.composition }),
                ...(body.seoTitle !== undefined && { seoTitle: body.seoTitle }),
                ...(body.seoDescription !== undefined && { seoDescription: body.seoDescription }),
                ...(body.relatedSlugs !== undefined && { relatedSlugs: body.relatedSlugs ?? Prisma.DbNull }),
                ...(body.oldPriceKgs !== undefined && { oldPriceKgs: body.oldPriceKgs }),
                ...(body.priceKgs !== undefined && { priceKgs: body.priceKgs }),
                ...(body.inStock !== undefined && { inStock: body.inStock }),
                ...(body.isActive !== undefined && { isActive: body.isActive }),
                ...(body.isFeatured !== undefined && { isFeatured: body.isFeatured }),
                ...(body.shortBenefits && { shortBenefits: body.shortBenefits }),
                ...(body.forWhom !== undefined && { forWhom: body.forWhom ?? Prisma.DbNull }),
                ...(body.keyNotes !== undefined && { keyNotes: body.keyNotes ?? Prisma.DbNull }),
                ...(body.howToUse !== undefined && { howToUse: body.howToUse ?? Prisma.DbNull }),
                ...(body.cautions !== undefined && { cautions: body.cautions ?? Prisma.DbNull }),
                ...(body.storage !== undefined && { storage: body.storage ?? Prisma.DbNull }),
                ...(body.images && { images: body.images }),
            },
        });

        return privateJson({
            success: true,
            product,
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return privateJson({ success: false, error: 'Товар с таким slug уже существует' }, { status: 409 });
        console.error('Ошибка обновления товара');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}

// DELETE /api/admin/products/[id] - удалить товар
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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
        const { id } = await params;

        // Проверяем существование товара
        const existingProduct = await prisma.product.findUnique({
            where: { id },
        });

        if (!existingProduct) {
            return privateJson(
                { success: false, error: 'Товар не найден' },
                { status: 404 }
            );
        }

        // Сохраняем товар и ссылки исторических заказов.
        await prisma.product.update({
            where: { id },
            data: { isActive: false },
        });

        return privateJson({
            success: true,
            message: 'Товар скрыт',
        });
    } catch {
        console.error('Ошибка удаления товара');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}
