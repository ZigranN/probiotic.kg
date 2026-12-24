import Catalog from "@/components/Catalog";
import Link from "next/link";
import { deliverySummary } from "@/lib/delivery-seo";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Каталог — Maxilin EnergyMax",
    description:
        "Каталог продукции EnergyMax: Maxilin жидкий и сухой. Выбор формата, цены, наличие, заказ в WhatsApp.",
    alternates: { canonical: "/product" },
};

export default function ProductsPage() {
    return (
        <main className="min-h-screen bg-[#F4F7F5]">
            <section className="mx-auto max-w-6xl px-6 pt-8 text-sm text-[#29380E]">
                <h1 className="text-2xl font-bold">Каталог продукции EnergyMax</h1>
                <h2 className="mt-3 font-bold">Доставка по Кыргызстану</h2>
                <p>{deliverySummary} <Link href="/delivery" className="text-[#21AA57] underline">Подробнее</Link></p>
            </section>
            <Catalog />
        </main>
    );
}
