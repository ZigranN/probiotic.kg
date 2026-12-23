import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const pages = [
    ["layout.tsx", true],
    ["page.tsx", true],
    ["orders/page.tsx", true],
    ["products/page.tsx", true],
    ["../dashboard/page.tsx", false],
    ["../dashboard/orders/page.tsx", false],
];

function loadPage(file, authorization, calls) {
    const source = fs.readFileSync(path.join(__dirname, file), "utf8");
    const code = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const db = new Proxy({}, {
        get: (_, model) => new Proxy({}, {
            get: (_, method) => async (args) => {
                calls.push({ model, method, args });
                if (method === "findUnique") return { orders: [] };
                if (method === "findMany") return [];
                return 0;
            },
        }),
    });
    const exports = {};
    const requireMock = (name) => {
        if (name === "@/lib/auth/authorization") return { getAuthorization: async () => authorization };
        if (name === "next/navigation") return { redirect: (url) => { throw new Error(`redirect:${url}`); } };
        if (name === "@/lib/prisma") return { prisma: db };
        if (name === "react/jsx-runtime") return { jsx: () => null, jsxs: () => null };
        return {};
    };
    vm.runInNewContext(code, { exports, require: requireMock });
    return exports.default;
}

for (const [file, admin] of pages) {
    test(`${file}: отказ до обращения к базе`, async () => {
        for (const [authorization, destination] of [
            [{ ok: false, status: 401 }, "/auth/login"],
            [{ ok: false, status: 403 }, "/"],
            ...(admin ? [[{ ok: true, user: { id: "user-1", role: "USER" } }, "/"]] : []),
        ]) {
            const calls = [];
            const page = loadPage(file, authorization, calls);
            await assert.rejects(page({ children: "content" }), { message: `redirect:${destination}` });
            assert.equal(calls.length, 0);
        }
    });
}

test("кабинет запрашивает только данные подтверждённого пользователя", async () => {
    for (const file of ["../dashboard/page.tsx", "../dashboard/orders/page.tsx"]) {
        const calls = [];
        const page = loadPage(file, { ok: true, user: { id: "user-1", role: "USER" } }, calls);
        await page();
        assert.equal(calls.length, 1);
        assert.equal(calls[0].args.where[file.includes("orders/") ? "userId" : "id"], "user-1");
    }
});

test("администратор допускается к страницам", async () => {
    for (const [file, admin] of pages) {
        if (!admin) continue;
        const calls = [];
        const page = loadPage(file, { ok: true, user: { id: "admin-1", role: "ADMIN" } }, calls);
        await page({ children: "content", searchParams: Promise.resolve({}) });
        assert.equal(calls.length > 0, file !== "layout.tsx");
    }
});