import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const read = vi.hoisted(() => vi.fn());
vi.mock('@/lib/commerce/read', () => ({ readCommerceCatalog: read }));
vi.mock('@/components/product/ProductCard', () => ({ default: ({ product }: { product: { name: string } }) => createElement('span', null, product.name) }));
import Catalog from '@/components/Catalog';

describe('catalog category filter', () => {
    it('shows active category labels and keeps uncategorized products visible', async () => {
        read.mockResolvedValue([
            { id: 'a', name: 'A', displayPrice: 1, productCategory: { id: 'c', name: 'Активная', isActive: true } },
            { id: 'b', name: 'B', displayPrice: 2, productCategory: { id: 'd', name: 'Скрытая', isActive: false } },
            { id: 'e', name: 'C', displayPrice: 3, productCategory: null },
        ]);
        const html = renderToStaticMarkup(await Catalog());
        expect(html).toContain('Активная');
        expect(html).not.toContain('Скрытая');
        expect(html).toContain('>A</span>');
        expect(html).toContain('>B</span>');
        expect(html).toContain('>C</span>');
        expect(html).not.toContain(' hidden');
    });
});