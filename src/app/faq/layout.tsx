import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Вопросы и ответы",
    alternates: { canonical: "/faq" },
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
    return children;
}