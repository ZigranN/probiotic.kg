import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomeProductFilter from "@/components/HomeProductFilter";

describe("homepage category filter", () => {
    it("renders all products in initial HTML with database category labels", () => {
        const html = renderToStaticMarkup(createElement(HomeProductFilter, {
            categories: [{ id: "cat", name: "Категория из базы" }],
            items: [{ id: "a", categoryId: "cat", content: "Товар A" }, { id: "b", categoryId: null, content: "Товар B" }],
        }));
        expect(html).toContain("Все товары");
        expect(html).toContain("Категория из базы");
        expect(html).toContain("Товар A");
        expect(html).toContain("Товар B");
        expect(html).not.toContain(" hidden");
    });
});