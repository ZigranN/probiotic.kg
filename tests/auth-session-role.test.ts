import { describe, expect, it, vi } from "vitest";
import type { NextAuthConfig } from "next-auth";

const captured = vi.hoisted(() => ({ config: undefined as unknown }));
vi.mock("next-auth", () => ({ default: (config: unknown) => {
    captured.config = config;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
} }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("next-auth/providers/credentials", () => ({ default: (config: unknown) => config }));
vi.mock("next-auth/providers/google", () => ({ default: (config: unknown) => config }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import "@/lib/auth";

describe("authentication role callbacks", () => {
    it("propagates the authenticated ADMIN role through JWT into session", async () => {
        const callbacks = (captured.config as NextAuthConfig).callbacks;
        const jwt = callbacks?.jwt;
        const sessionCallback = callbacks?.session;
        if (!jwt || !sessionCallback) throw new Error("Missing authentication callbacks");
        const token = await jwt({ token: {}, user: { id: "admin-1", role: "ADMIN" } } as Parameters<typeof jwt>[0]);
        expect(token).toMatchObject({ sub: "admin-1", role: "ADMIN" });
        const session = await sessionCallback({ session: { user: {}, expires: "" }, token } as Parameters<typeof sessionCallback>[0]);
        expect(session.user).toMatchObject({ id: "admin-1", role: "ADMIN" });
    });
});