import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SuperProbioticPage, { metadata } from "@/app/maxilin/superprobiotic/page";
import { products } from "@/lib/content";

describe("content remediation", () => {
    it("renders an informational Superprobiotic page without an invented offer or fixed price", () => {
        const html = renderToStaticMarkup(<SuperProbioticPage />);
        expect(html).not.toMatch(/7\s*800|7800|schema\.org\/InStock|"@type":"Offer"/i);
        expect(html).toContain('/product');
        expect(metadata.alternates?.canonical).toBe('/maxilin/superprobiotic');
    });

    it("does not publish unverified static testimonials", () => {
        expect(products.every(product => !product.reviews?.length)).toBe(true);
    });
});