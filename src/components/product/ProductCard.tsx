"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { firstProductImage, type CartProduct } from "./product-types";

export default function ProductCard({ product }: { product: CartProduct & { description: string; oldPriceKgs: number | null; available: boolean; priceVaries?: boolean } }) {
    const image = firstProductImage(product.images);

    return (
        <div className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#d7e0d7] bg-white p-3 sm:p-4">
            {/* Бэдж скидки или Хит */}
            {product.available && (
                <div className="absolute left-6 top-6 z-10 rounded-full bg-[#123D32] px-3 py-1 text-[10px] font-bold text-white">
                    В НАЛИЧИИ
                </div>
            )}

            {/* Изображение */}
            <div className="relative mb-4 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[#F8F7F2] p-4">
                {image?.src ? (
                    <Image
                        src={image.src}
                        alt={image.alt || product.name}
                        fill
                        sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
                        className="object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                ) : (
                    <span className="text-sm text-gray-500">Изображение отсутствует</span>
                )}
            </div>

            {/* Текст */}
            <div className="flex flex-col flex-grow px-2">
                <h3 className="mb-2 text-base font-semibold leading-tight text-[#202B27] sm:text-lg">
                    {product.name}
                </h3>

                <p className="mb-6 line-clamp-2 text-sm leading-relaxed text-[#53665b]">
                    {product.description}
                </p>
                <p className="mb-3 text-xs font-medium text-[#53665b]">{product.available ? "В наличии" : "Нет в наличии"}</p>

                {/* Цена и Кнопка */}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-gray-50 pt-4">
                    <div>
                        {product.priceKgs > 0 && product.oldPriceKgs != null && product.oldPriceKgs > product.priceKgs && (
                            <span className="block text-[10px] text-[#A8A496] line-through decoration-[#D4AF37]">
                                {product.oldPriceKgs} сом
                            </span>
                        )}
                        <span className="text-base font-bold text-[#123D32] sm:text-xl">
                            {product.priceKgs > 0 ? <>{product.priceVaries ? "от " : ""}{product.priceKgs.toLocaleString("ru-RU")} <span className="text-xs">сом</span></> : "Цена уточняется"}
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