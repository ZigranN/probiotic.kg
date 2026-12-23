import { describe, expect, it } from "vitest";
import { analyticsConsent, isValidConsent } from "@/lib/cookie-consent";
import { firstProductImage } from "@/components/product/product-types";

describe("cookie consent", () => {
    it("fails closed without explicit analytics consent", () => {
        for (const value of [null, "bad json", "null", "{}", '{"analytics":false}', '{"analytics":"true"}']) {
            expect(analyticsConsent(value)).toBe(false);
        }
        expect(analyticsConsent('{"analytics":true}')).toBe(true);
        expect(isValidConsent("bad json")).toBe(false);
    });
});

describe("product images", () => {
    it("safely reads the first image or returns a fallback signal", () => {
        expect(firstProductImage(null)).toBeNull();
        expect(firstProductImage([])).toBeNull();
        expect(firstProductImage([{ src: 2 }])).toBeNull();
        expect(firstProductImage([{ src: "/image.png", alt: "Товар" }])).toEqual({ src: "/image.png", alt: "Товар" });
    });
});