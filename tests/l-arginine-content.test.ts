import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/commerce/read", () => ({ readCommerceProduct: read }));
vi.mock("@/components/product/ProductTabs", () => ({ default: ({ product }: { product: { description: string } }) => createElement("div", null, product.description) }));
import LArgininePage from "@/app/l-arginine/page";

describe("L-Arginine managed content", () => {
    it("renders database-backed details alongside existing editorial content", async () => {
        read.mockResolvedValueOnce({ name: "Managed product", content: { description: "Updated database description" } });
        const html = renderToStaticMarkup(await LArgininePage());
        expect(read).toHaveBeenCalledWith("l-arginine-sublingual-gel");
        expect(html).toContain("Updated database description");
        expect(html).toContain("L-Аргинин");
    });

    it("preserves the editorial page if the database is unavailable", async () => {
        read.mockRejectedValueOnce(new Error("unavailable"));
        const html = renderToStaticMarkup(await LArgininePage());
        expect(html).toContain("L-Аргинин");
        expect(html).not.toContain("Updated database description");
    });
});