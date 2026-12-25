"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Grid2X2, Home, Menu, MessageCircle, ShoppingCart, User, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { headerNavigation, partnerLink } from "@/config/navigation";
import { seller } from "@/config/seller";
import { useCartStore } from "@/lib/store/cartStore";

export default function Header() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const menuButton = useRef<HTMLButtonElement>(null);
    const mobileMenu = useRef<HTMLDivElement>(null);
    const pathname = usePathname();
    const [previousPathname, setPreviousPathname] = useState(pathname);
    const { data: session } = useSession();
    const totalItems = useCartStore((state) => state.getTotalItems());
    const whatsappUrl = `https://wa.me/${seller.whatsappPhone}?text=${encodeURIComponent("Здравствуйте! Хочу узнать подробнее о продукции.")}`;

    useEffect(() => {
        function handleEscape(event: KeyboardEvent) {
            if (event.key !== "Escape") return;
            if (isMenuOpen) {
                setIsMenuOpen(false);
                menuButton.current?.focus();
            }
            setOpenGroup(null);
        }
        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [isMenuOpen]);

    useEffect(() => {
        if (!isMenuOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        mobileMenu.current?.querySelector<HTMLAnchorElement>("a")?.focus();
        const closeOnHistory = () => { setIsMenuOpen(false); setOpenGroup(null); };
        const desktop = window.matchMedia("(min-width: 1280px)");
        const closeOnDesktop = (event: MediaQueryListEvent) => {
            if (event.matches) { setIsMenuOpen(false); setOpenGroup(null); }
        };
        window.addEventListener("popstate", closeOnHistory);
        desktop.addEventListener("change", closeOnDesktop);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("popstate", closeOnHistory);
            desktop.removeEventListener("change", closeOnDesktop);
        };
    }, [isMenuOpen]);

    if (pathname !== previousPathname) {
        setPreviousPathname(pathname);
        setIsMenuOpen(false);
        setOpenGroup(null);
    }

    const closeMenu = () => {
        setIsMenuOpen(false);
        setOpenGroup(null);
    };

    return (
        <>
            <header className={`sticky top-0 ${isMenuOpen ? "z-[80]" : "z-50"} border-b border-[#d7e0d7] bg-white shadow-sm`}>
                <div className="container mx-auto flex min-h-[70px] items-center justify-between gap-3 px-4 md:px-6">
                    <Link href="/" aria-label={`${seller.siteName} — главная`} onClick={closeMenu} className="shrink-0">
                        <Image src="/images/logo-main.webp" alt={`${seller.siteName} — продукция EnergyMax`} width={130} height={36} priority className="h-auto w-[115px]" />
                    </Link>
                    <nav aria-label="Основная навигация" className="hidden items-center gap-1 xl:flex">
                        <Link href="/" onClick={closeMenu} className="rounded-lg px-2 py-3 text-xs font-bold text-[#123D32] hover:bg-[#F4F6EF]">Главная</Link>
                        {headerNavigation.map((item) => "href" in item ? (
                            <Link key={item.label} href={item.href} onClick={closeMenu} className="rounded-lg px-2 py-3 text-xs font-bold text-[#29380E] hover:bg-[#F4F7F5]">{item.label}</Link>
                        ) : (
                            <div key={item.label} className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpenGroup(null); }}>
                                <button type="button" aria-expanded={openGroup === item.label} onClick={() => setOpenGroup(openGroup === item.label ? null : item.label)} className="flex items-center gap-1 rounded-lg px-2 py-3 text-xs font-bold text-[#29380E] hover:bg-[#F4F7F5]">
                                    {item.label}<ChevronDown className="h-4 w-4" aria-hidden="true" />
                                </button>
                                {openGroup === item.label && <div className="absolute left-0 top-full w-60 rounded-xl border border-gray-100 bg-white p-2 shadow-xl">
                                    {item.links.map((link) => <Link key={link.href} href={link.href} onClick={closeMenu} className="block rounded-lg px-3 py-2 text-sm text-[#29380E] hover:bg-[#F4F7F5]">{link.label}</Link>)}
                                </div>}
                            </div>
                        ))}
                        <Link href="/#footer" onClick={closeMenu} className="rounded-lg px-2 py-3 text-xs font-bold text-[#123D32] hover:bg-[#F4F6EF]">Контакты</Link>
                    </nav>
                    <div className="hidden items-center gap-2 xl:flex">
                        <Link href={partnerLink.href} className="rounded-full bg-[#123D32] px-4 py-3 text-xs font-bold text-white hover:bg-[#205b49]">{partnerLink.label}</Link>
                        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Написать в WhatsApp" className="rounded-full p-2 text-[#21AA57]"><MessageCircle className="h-5 w-5" aria-hidden="true" /></a>
                        <Link href="/cart" aria-label={`Корзина, товаров: ${totalItems}`} className="relative rounded-full p-2 text-[#29380E]"><ShoppingCart className="h-5 w-5" aria-hidden="true" />{totalItems > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#D4AF37] px-1 text-[10px] text-white">{totalItems}</span>}</Link>
                        <Link href={session ? "/dashboard" : "/auth/login"} aria-label={session ? "Кабинет" : "Войти"} className="rounded-full p-2 text-[#29380E]"><User className="h-5 w-5" aria-hidden="true" /></Link>
                    </div>
                    <button ref={menuButton} type="button" aria-label={isMenuOpen ? "Закрыть меню" : "Открыть меню"} aria-expanded={isMenuOpen} aria-controls="mobile-menu" onClick={() => { if (isMenuOpen) closeMenu(); else setIsMenuOpen(true); }} className="rounded-xl bg-[#F4F7F5] p-3 text-[#29380E] xl:hidden">
                        {isMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
                    </button>
                </div>
                <div ref={mobileMenu} id="mobile-menu" hidden={!isMenuOpen} className="absolute left-0 top-full max-h-[calc(100dvh-132px-env(safe-area-inset-bottom))] w-full overflow-y-auto overscroll-contain border-t border-gray-100 bg-white px-4 pb-4 shadow-xl md:max-h-[calc(100dvh-70px-env(safe-area-inset-bottom))] xl:hidden">
                    <nav aria-label="Мобильная навигация" className="container mx-auto py-4">
                        <Link href="/" onClick={closeMenu} className="block rounded-lg px-3 py-3 font-bold text-[#29380E]">Главная</Link>
                        {headerNavigation.map((item, index) => "href" in item ? (
                            <Link key={item.label} href={item.href} onClick={closeMenu} className="block rounded-lg px-3 py-3 font-bold text-[#29380E]">{item.label}</Link>
                        ) : (
                            <div key={item.label} className="border-t border-gray-100 py-2">
                                <button type="button" aria-expanded={openGroup === item.label} aria-controls={`mobile-group-${index}`} onClick={() => setOpenGroup(openGroup === item.label ? null : item.label)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-bold text-[#29380E]">
                                    {item.label}<ChevronDown className={`h-4 w-4 transition-transform ${openGroup === item.label ? "rotate-180" : ""}`} aria-hidden="true" />
                                </button>
                                <div id={`mobile-group-${index}`} hidden={openGroup !== item.label}>
                                    {item.links.map((link) => <Link key={link.href} href={link.href} onClick={closeMenu} className="block px-5 py-2 text-sm text-[#29380E]/80">{link.label}</Link>)}
                                </div>
                            </div>
                        ))}
                        <div className="mt-3 grid gap-2 border-t border-gray-100 pt-4">
                            <Link href={partnerLink.href} onClick={closeMenu} className="rounded-xl bg-[#123D32] px-4 py-3 text-center font-bold text-white">{partnerLink.label}</Link>
                            <Link href="/#footer" onClick={closeMenu} className="px-3 py-3 text-sm font-bold text-[#123D32]">Контакты</Link>
                            <Link href="/cart" onClick={closeMenu} className="px-3 py-2 text-sm font-bold text-[#29380E]">Корзина ({totalItems})</Link>
                            <Link href={session ? "/dashboard" : "/auth/login"} onClick={closeMenu} className="px-3 py-2 text-sm font-bold text-[#29380E]">{session ? "Кабинет" : "Войти"}</Link>
                            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={closeMenu} className="px-3 py-2 text-sm font-bold text-[#21AA57]">WhatsApp</a>
                            <a href={`tel:${seller.phoneHref}`} onClick={closeMenu} className="px-3 py-2 text-sm font-bold text-[#29380E]">{seller.phone}</a>
                        </div>
                    </nav>
                </div>
            </header>
            <nav aria-label="Быстрая навигация" className="fixed bottom-0 left-0 right-0 z-[60] grid grid-cols-4 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
                <Link href="/" onClick={closeMenu} className="flex min-h-[62px] flex-col items-center justify-center gap-1 text-[#29380E]"><Home className="h-5 w-5" aria-hidden="true" /><span className="text-[9px] font-bold uppercase">Главная</span></Link>
                <Link href="/product" onClick={closeMenu} className="flex min-h-[62px] flex-col items-center justify-center gap-1 text-[#29380E]"><Grid2X2 className="h-5 w-5" aria-hidden="true" /><span className="text-[9px] font-bold uppercase">Каталог</span></Link>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={closeMenu} className="flex min-h-[62px] flex-col items-center justify-center gap-1 text-[#21AA57]"><MessageCircle className="h-5 w-5" aria-hidden="true" /><span className="text-[9px] font-bold uppercase">WhatsApp</span></a>
                <Link href="/cart" onClick={closeMenu} aria-label={`Корзина, товаров: ${totalItems}`} className="relative flex min-h-[62px] flex-col items-center justify-center gap-1 text-[#29380E]"><ShoppingCart className="h-5 w-5" aria-hidden="true" /><span className="text-[9px] font-bold uppercase">Корзина</span>{totalItems > 0 && <span className="absolute right-[calc(50%-20px)] top-2 rounded-full bg-[#D4AF37] px-1 text-[9px] text-white">{totalItems}</span>}</Link>
            </nav>
        </>
    );
}