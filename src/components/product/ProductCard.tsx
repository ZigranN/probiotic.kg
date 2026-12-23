"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { firstProductImage, type CartProduct } from "./product-types";

export default function ProductCard({ product }: { product: CartProduct & { description: string; oldPriceKgs: number | null; available: boolean } }) {
    const image = firstProductImage(product.images);

    return (
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#d7e0d7] bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
            {/* Бэдж скидки или Хит */}
            {product.available && (
                <div className="absolute left-6 top-6 z-10 rounded-full bg-[#123D32] px-3 py-1 text-[10px] font-bold text-white">
                    В НАЛИЧИИ
                </div>
            )}

            {/* Изображение */}
            <div className="relative mb-4 flex h-64 w-full items-center justify-center overflow-hidden rounded-xl bg-[#F4F6EF] p-6">
                {image?.src ? (
                    <Image
                        src={image.src}
                        alt={image.alt || product.name}
                        fill
                        className="object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                ) : (
                    <span className="text-sm text-gray-500">Изображение отсутствует</span>
                )}
            </div>

            {/* Текст */}
            <div className="flex flex-col flex-grow px-2">
                <h3 className="mb-2 text-xl font-bold leading-tight text-[#202B27]">
                    {product.name}
                </h3>

                <p className="mb-6 line-clamp-2 text-sm leading-relaxed text-[#53665b]">
                    {product.description}
                </p>
                <p className="mb-3 text-xs font-medium text-[#53665b]">{product.available ? "В наличии" : "Нет в наличии"}</p>

                {/* Цена и Кнопка */}
                <div className="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between">
                    <div>
                        {product.oldPriceKgs && (
                            <span className="block text-[10px] text-[#A8A496] line-through decoration-[#D4AF37]">
                                {product.oldPriceKgs} сом
                            </span>
                        )}
                        <span className="text-xl font-bold text-[#123D32]">
                            от {product.priceKgs} <span className="text-xs">сом</span>
                        </span>
                    </div>

                    <div className="flex gap-2">
                        <Link
                            href={`/product/${product.slug}`}
                            aria-label={`Подробнее: ${product.name}`}
                            className="rounded-xl bg-[#F4F6EF] p-3 text-[#123D32] transition-colors hover:bg-[#123D32] hover:text-white"
                        >
                            <ArrowRight className="w-5 h-5" />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}