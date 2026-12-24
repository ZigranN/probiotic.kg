import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const catalog = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/commerce/read", () => ({ readCommerceCatalog: catalog.read }));
import HomePage from "@/app/page";

describe("homepage product images", () => {
    it("uses the saved primary image in the hero and catalog", async () => {
        catalog.read.mockResolvedValue([{ id: "p1", slug: "maxilin-liquid", name: "Product", images: [{ src: "/saved-photo.jpg", alt: "Saved image" }], displayPrice: 650, available: true }]);
        const html = renderToStaticMarkup(await HomePage());
        expect(html.match(/alt="Saved image"/g)).toHaveLength(3);
        expect(html).not.toContain('alt="Жидкий Максилин — кисломолочный пробиотик"');
    });

    it("does not restore a hero image for an intentionally empty gallery", async () => {
        catalog.read.mockResolvedValue([{ id: "p1", slug: "maxilin-liquid", name: "Product", images: [], displayPrice: 650, available: true }]);
        const html = renderToStaticMarkup(await HomePage());
        expect(html).not.toContain('alt="Жидкий Максилин — кисломолочный пробиотик"');
    });

    it("renders all products supplied by the catalog with their current prices", async () => {
        catalog.read.mockResolvedValue([
            { id: "p1", slug: "new-product", name: "New product", images: [], displayPrice: 1234, available: true },
            { id: "p2", slug: "second-product", name: "Second product", images: [], displayPrice: 5678, available: false },
        ]);
        const html = renderToStaticMarkup(await HomePage());
        expect(html).toContain("/product/new-product");
        expect(html).toContain("/product/second-product");
        expect(html.replace(/\s/g, "")).toContain("1234");
        expect(html.replace(/\s/g, "")).toContain("5678");
        expect(html).toContain("Нет в наличии");
    });
});