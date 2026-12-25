import { redirect, notFound } from 'next/navigation';
import { getAuthorization } from '@/lib/auth/authorization';
import { prisma } from '@/lib/prisma';
import ProductEditor from './product-editor';

export const dynamic = 'force-dynamic';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
    const authorization = await getAuthorization();
    if (!authorization.ok) redirect(authorization.status === 401 ? '/auth/login' : '/');
    if (authorization.user.role !== 'ADMIN') redirect('/');
    const { id } = await params;
    const product = await prisma.product.findUnique({
        where: { id },
        select: { id: true, name: true, slug: true, productCategoryId: true, brandId: true, sortOrder: true, form: true, description: true, subtitle: true, composition: true, shortBenefits: true, howToUse: true, cautions: true, seoTitle: true, seoDescription: true, relatedSlugs: true, priceKgs: true, oldPriceKgs: true, inStock: true, isActive: true, isFeatured: true, images: true,
            saleVariants: { where: { kind: 'FIXED' }, orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, sku: true, unitLabel: true, unitsPerPack: true, priceKgs: true, availability: true, isActive: true, flavor: true, packagingType: true, isDefault: true, sortOrder: true } } },
    });
    if (!product) notFound();
    return <ProductEditor product={product} />;
}