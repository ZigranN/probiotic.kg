import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Информация о продукции",
    alternates: { canonical: "/info" },
};

export default function InfoLayout({ children }: { children: React.ReactNode }) {
    return children;
}