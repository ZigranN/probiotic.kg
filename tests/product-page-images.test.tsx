import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const catalog = vi.hoisted(() => ({ product: vi.fn(), list: vi.fn() }));
vi.mock('@/lib/commerce/read', () => ({ readCommerceProduct: catalog.product, readCommerceCatalog: catalog.list }));
vi.mock('@/components/product/ProductGallery', () => ({ default: ({ images }: { images: { src: string }[] }) => <div data-gallery={images.map(image => image.src).join(',')} /> }));
vi.mock('@/components/product/AddToCartSection', () => ({ default: () => null }));
vi.mock('@/components/product/ProductTabs', () => ({ default: () => null }));
vi.mock('@/components/product/ReviewForm', () => ({ default: () => null }));
vi.mock('@/components/product/ReviewsList', () => ({ default: () => null }));
import ProductPage, { generateMetadata } from '@/app/product/[slug]/page';

describe('product page images', () => {
    it.each([[['/saved.jpg', '/second.jpg']], [[]]])('keeps gallery, metadata and structured data aligned for %j', async (sources) => {
        const content = { slug: 'test', name: 'Test', description: 'Description', category: 'probiotic', shortBenefits: [], images: sources.map(src => ({ src, alt: 'Photo' })), relatedSlugs: ['related'] };
        catalog.product.mockResolvedValue({ id: 'p', content, priceKgs: 100, oldPriceKgs: null, available: true, inStock: true, variants: [], saleVariants: [] });
        catalog.list.mockResolvedValue([{ slug: 'related', content: { slug: 'related', name: 'Related', images: [{ src: '/related.jpg', alt: 'Related' }] }, displayPrice: 200 }]);
        const params = Promise.resolve({ slug: 'test' });
        const metadata = await generateMetadata({ params });
        const html = renderToStaticMarkup(await ProductPage({ params }));
        expect(html).toContain(`data-gallery="${sources.join(',')}"`);
        const schemas = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        expect(schemas[0].image.map((url: string) => new URL(url).pathname)).toEqual(sources);
        expect((metadata.openGraph as { images: { url: string }[] }).images.map(image => image.url)).toEqual(sources.slice(0, 1));
        expect((metadata.twitter as { images: string[] }).images).toEqual(sources.slice(0, 1));
        expect(html).toContain('Related');
    });
});