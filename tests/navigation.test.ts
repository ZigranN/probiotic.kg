import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import nextConfig from "../next.config.mjs";
import { KYRGYZSTAN_REGISTRATION_URL, RUSSIA_SHOP_URL } from "@/config/partners";
import { footerNavigation, headerNavigation } from "@/config/navigation";

const mocks = vi.hoisted(() => ({
    authorization: vi.fn(),
    user: vi.fn(),
    links: [] as string[],
}));

vi.mock("@/lib/auth/authorization", () => ({ getAuthorization: mocks.authorization }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.user } } }));
vi.mock("next/link", () => ({
    default: ({ href, children }: { href: string; children: ReactNode }) => {
        mocks.links.push(href);
        return createElement("a", { href }, children);
    },
}));

import DashboardPage from "@/app/dashboard/page";

async function redirects() {
    if (!nextConfig.redirects) throw new Error("Redirect configuration is missing");
    return nextConfig.redirects();
}

async function renderDashboard(orders: unknown[] = []) {
    mocks.user.mockResolvedValue({ firstName: "Тест", lastName: "", email: "test@example.com", phone: null, orders });
    return renderToStaticMarkup(await DashboardPage());
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.links.length = 0;
    mocks.authorization.mockResolvedValue({ ok: true, user: { id: "user-1" } });
});

describe("P0.3 navigation", () => {
    it("exposes the shared partnership destinations in header and footer", () => {
        const header = headerNavigation.flatMap((item) => "links" in item ? item.links : [item]);
        const footer = footerNavigation.flatMap((group) => group.links);
        for (const href of ["/product", "/about", "/mentorship", "/business#marketing-plan", "/business#packages", "/business#registration"]) {
            expect(header.map((link) => link.href)).toContain(href);
            expect(footer.map((link) => link.href)).toContain(href);
        }
        expect(footer.map((link) => link.href)).toContain("/cart");
    });
    it("ROUTE-01 redirects marketing to business", async () => {
        expect(await redirects()).toContainEqual({ source: "/marketing", destination: "/business", permanent: false });
    });

    it("ROUTE-02 redirects marketing-plan to business", async () => {
        expect(await redirects()).toContainEqual({ source: "/marketing-plan", destination: "/business", permanent: false });
    });

    it("ROUTE-03 redirects the old catalog path", async () => {
        expect(await redirects()).toContainEqual({ source: "/catalog", destination: "/product", permanent: false });
    });

    it("ROUTE-04 redirects all unavailable arginine variants", async () => {
        const rules = await redirects();
        for (const flavor of ["tmin", "tmin-gvozdika", "gvozdika", "myata"]) {
            expect(rules).toContainEqual({ source: `/product/l-arginine-${flavor}`, destination: "/product/l-arginine-sublingual-gel", permanent: false });
        }
    });

    it("ROUTE-05 preserves the permanent legacy product redirect", async () => {
        expect(await redirects()).toContainEqual({ source: "/product/maxilin-superprobiotic-50", destination: "/maxilin/superprobiotic", permanent: true });
    });

    it("ROUTE-06 has no duplicate redirect sources or redirect cycles", async () => {
        const rules = await redirects();
        const destinations = new Map(rules.map(({ source, destination }) => [source, destination]));
        expect(destinations.size).toBe(rules.length);
        for (const source of destinations.keys()) {
            const visited = new Set<string>();
            let current: string | undefined = source;
            while (current && destinations.has(current)) {
                expect(visited.has(current), `redirect cycle from ${source} at ${current}`).toBe(false);
                visited.add(current);
                current = destinations.get(current);
            }
        }
    });

    it("ROUTE-07 renders the dashboard without links to missing profile or address pages", async () => {
        const html = await renderDashboard();
        expect(html).toContain("Тест");
        expect(mocks.links).toContain("/dashboard/orders");
        expect(mocks.links).not.toContain("/dashboard/profile");
        expect(mocks.links).not.toContain("/dashboard/addresses");
    });

    it("ROUTE-08 renders the empty dashboard catalog link", async () => {
        const html = await renderDashboard();
        expect(html).toContain("У вас пока нет заказов");
        expect(mocks.links).toContain("/#catalog");
    });

    it("ROUTE-09 retains the Kyrgyzstan referral ID", () => {
        const url = new URL(KYRGYZSTAN_REGISTRATION_URL);
        expect(url.origin + url.pathname).toBe("https://energymaxgroup.kg/cabinet/registration");
        expect(url.searchParams.get("invite")).toBe("8e1245214efcc80803f6e0215e999eae");
    });

    it("ROUTE-10 retains the Russia referral ID", () => {
        const url = new URL(RUSSIA_SHOP_URL);
        expect(url.origin).toBe("https://nrg-max.ru");
        expect(url.pathname).toBe("/cabinet/referral-shop/7fb8399cfd0b74f7ae6d88188e78e439");
    });

    it("ROUTE-11 links a displayed order to its details", async () => {
        const html = await renderDashboard([{ id: "order-123", createdAt: new Date("2025-01-01"), totalPrice: 100, status: "PENDING", _count: { items: 1 } }]);
        expect(html).toContain("100 сом");
        expect(mocks.links).toContain("/dashboard/orders/order-123");
        expect(mocks.links).not.toContain("/#catalog");
    });

    it("ROUTE-12 redirects guests to login without loading user data", async () => {
        mocks.authorization.mockResolvedValue({ ok: false, status: 401 });
        await expect(DashboardPage()).rejects.toMatchObject({ digest: expect.stringContaining("/auth/login") });
        expect(mocks.user).not.toHaveBeenCalled();
    });
});