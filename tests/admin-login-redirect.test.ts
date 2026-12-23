import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), findUnique: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUnique } } }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));

import LoginRedirectPage from "@/app/auth/redirect/page";
import AdminLayout from "@/app/admin/layout";

beforeEach(() => { mocks.auth.mockReset(); mocks.findUnique.mockReset(); });

describe("server-verified login destination and admin access", () => {
    it("redirects an administrator to the admin panel", async () => {
        mocks.auth.mockResolvedValue({ user: { id: "1", role: "USER" } });
        mocks.findUnique.mockResolvedValue({ id: "1", role: "ADMIN" });
        await expect(LoginRedirectPage()).rejects.toThrow("redirect:/admin");
        await expect(AdminLayout({ children: "allowed" })).resolves.toBe("allowed");
    });

    it("uses the current database role when an admin token is stale", async () => {
        mocks.auth.mockResolvedValue({ user: { id: "1", role: "ADMIN" } });
        mocks.findUnique.mockResolvedValue({ id: "1", role: "USER" });
        await expect(LoginRedirectPage()).rejects.toThrow("redirect:/dashboard");
        await expect(AdminLayout({ children: "forbidden" })).rejects.toThrow("redirect:/");
    });

    it("rejects deleted users and unauthenticated sessions", async () => {
        mocks.auth.mockResolvedValue({ user: { id: "1" } });
        mocks.findUnique.mockResolvedValue(null);
        await expect(LoginRedirectPage()).rejects.toThrow("redirect:/auth/login");
        await expect(AdminLayout({ children: "forbidden" })).rejects.toThrow("redirect:/auth/login");
        mocks.auth.mockResolvedValue(null);
        await expect(LoginRedirectPage()).rejects.toThrow("redirect:/auth/login");
    });
});