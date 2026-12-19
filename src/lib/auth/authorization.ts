import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type Authorization =
    | { ok: true; user: { id: string; role: Role } }
    | { ok: false; status: 401 | 403 };

export async function getAuthorization(): Promise<Authorization> {
    const session = await auth();
    const id = session?.user && "id" in session.user ? session.user.id : undefined;
    if (typeof id !== "string" || id.trim() !== id || !id || id.length > 128) {
        return { ok: false, status: 401 };
    }

    const user = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true },
    });
    if (!user) return { ok: false, status: 401 };
    return { ok: true, user };
}

export function requireSameOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    if (!origin || origin === "null") return false;
    try {
        return new URL(origin).origin === new URL(request.url).origin &&
            origin === new URL(origin).origin;
    } catch {
        return false;
    }
}