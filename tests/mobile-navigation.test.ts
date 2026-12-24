import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { headerNavigation } from "@/config/navigation";

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: ComponentProps<"a">) => createElement("a", { href, ...props }, children) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
vi.mock("@/lib/store/cartStore", () => ({ useCartStore: (selector: (state: { getTotalItems: () => number }) => number) => selector({ getTotalItems: () => 2 }) }));

import Header from "@/components/Header";
import AiChatWidget from "@/components/AiChatWidget";

describe("mobile navigation", () => {
    it("renders collapsed groups with associated controls and preserves quick links", () => {
        const html = renderToStaticMarkup(createElement(Header));
        for (const [index, item] of headerNavigation.entries()) {
            if ("links" in item) {
                expect(html).toContain(`aria-expanded="false" aria-controls="mobile-group-${index}"`);
                expect(html).toContain(`id="mobile-group-${index}" hidden`);
            }
        }
        expect(html).toContain('id="mobile-menu" hidden');
        expect(html).toContain('aria-label="Корзина, товаров: 2"');
        expect(html).toContain("https://wa.me/");
        expect(html).toContain("safe-area-inset-bottom");
    });

    it("positions the assistant above the safe-area-aware quick navigation", () => {
        const html = renderToStaticMarkup(createElement(AiChatWidget));
        expect(html).toContain("bottom-[calc(6rem+env(safe-area-inset-bottom))]");
    });
});