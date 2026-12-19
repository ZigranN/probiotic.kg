import { NextRequest, NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";

import { getAuthorization, requireSameOrigin } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function withPrivateCache<T extends unknown[]>(handler: (...args: T) => Promise<NextResponse>) {
    return async (...args: T) => {
        const response = await handler(...args);
        response.headers.set("Cache-Control", "private, no-store");
        return response;
    };
}

const updateOrderSchema = z.object({
    status: z.enum(OrderStatus),
}).strict();

// ==========================================
// GET — получить один заказ
// ==========================================

export const GET = withPrivateCache(async (
    _request: NextRequest,
    {
        params,
    }: {
        params: Promise<{ id: string }>;
    },
) => {
    try {
        const authorization = await getAuthorization();
        if (!authorization.ok) {
            return NextResponse.json(
                { success: false, error: authorization.status === 401 ? "Необходима авторизация" : "Доступ запрещён" },
                { status: authorization.status },
            );
        }

        const { id } = await params;

        if (!id?.trim()) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Некорректный ID заказа",
                },
                {
                    status: 400,
                },
            );
        }

        const order = await prisma.order.findFirst({
            where: {
                id,
                ...(authorization.user.role === "ADMIN" ? {} : { userId: authorization.user.id }),
            },

            include: {
                items: true,

                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        phone: true,
                    },
                },
            },
        });

        if (!order) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Заказ не найден",
                },
                {
                    status: 404,
                },
            );
        }

        return NextResponse.json({
            success: true,
            order,
        });
    } catch {
        console.error("Ошибка получения заказа");

        return NextResponse.json(
            {
                success: false,
                error: "Не удалось получить заказ",
            },
            {
                status: 500,
            },
        );
    }
});

// ==========================================
// PATCH — изменить статус заказа
// ==========================================

export const PATCH = withPrivateCache(async (
    request: NextRequest,
    {
        params,
    }: {
        params: Promise<{ id: string }>;
    },
) => {
    try {
        if (!requireSameOrigin(request)) {
            return NextResponse.json(
                { success: false, error: "Недопустимый источник запроса" },
                { status: 403 },
            );
        }
        const authorization = await getAuthorization();
        if (!authorization.ok) {
            return NextResponse.json(
                { success: false, error: authorization.status === 401 ? "Необходима авторизация" : "Доступ запрещён" },
                { status: authorization.status },
            );
        }
        if (authorization.user.role !== "ADMIN") {
            return NextResponse.json(
                { success: false, error: "Доступ запрещён" },
                { status: 403 },
            );
        }

        const { id } = await params;

        if (!id?.trim()) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Некорректный ID заказа",
                },
                {
                    status: 400,
                },
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, error: "Некорректный запрос" },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return NextResponse.json(
                {
                    success: false,
                    error: "Некорректный запрос",
                },
                {
                    status: 400,
                },
            );
        }

        const parsed = updateOrderSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Некорректный статус заказа",
                    allowedStatuses:
                        Object.values(OrderStatus),
                },
                {
                    status: 400,
                },
            );
        }

        const { status } = parsed.data;

        const existingOrder =
            await prisma.order.findUnique({
                where: {
                    id,
                },

                select: {
                    id: true,
                },
            });

        if (!existingOrder) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Заказ не найден",
                },
                {
                    status: 404,
                },
            );
        }

        const order = await prisma.order.update({
            where: {
                id,
            },

            data: {
                status,
            },

            include: {
                items: true,
            },
        });

        return NextResponse.json({
            success: true,
            order,
        });
    } catch {
        console.error("Ошибка обновления заказа");

        return NextResponse.json(
            {
                success: false,
                error: "Не удалось обновить заказ",
            },
            {
                status: 500,
            },
        );
    }
});

// ==========================================
// DELETE — отменить заказ
// ==========================================

export const DELETE = withPrivateCache(async (
    request: NextRequest,
    {
        params,
    }: {
        params: Promise<{ id: string }>;
    },
) => {
    try {
        if (!requireSameOrigin(request)) {
            return NextResponse.json(
                { success: false, error: "Недопустимый источник запроса" },
                { status: 403 },
            );
        }
        const authorization = await getAuthorization();
        if (!authorization.ok) {
            return NextResponse.json(
                { success: false, error: authorization.status === 401 ? "Необходима авторизация" : "Доступ запрещён" },
                { status: authorization.status },
            );
        }
        if (authorization.user.role !== "ADMIN") {
            return NextResponse.json(
                { success: false, error: "Доступ запрещён" },
                { status: 403 },
            );
        }

        const { id } = await params;

        if (!id?.trim()) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Некорректный ID заказа",
                },
                {
                    status: 400,
                },
            );
        }

        const existingOrder =
            await prisma.order.findUnique({
                where: {
                    id,
                },

                select: {
                    id: true,
                    status: true,
                },
            });

        if (!existingOrder) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Заказ не найден",
                },
                {
                    status: 404,
                },
            );
        }

        if (
            existingOrder.status ===
            OrderStatus.CANCELLED
        ) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Заказ уже отменён",
                },
                {
                    status: 409,
                },
            );
        }

        const order = await prisma.order.update({
            where: {
                id,
            },

            data: {
                status: OrderStatus.CANCELLED,
            },

            include: {
                items: true,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Заказ отменён",
            order,
        });
    } catch {
        console.error("Ошибка отмены заказа");

        return NextResponse.json(
            {
                success: false,
                error: "Не удалось отменить заказ",
            },
            {
                status: 500,
            },
        );
    }
});