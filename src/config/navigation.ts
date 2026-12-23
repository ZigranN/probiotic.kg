export type NavigationLink = {
    label: string;
    href: string;
};

export type NavigationGroup = {
    label: string;
    links: readonly NavigationLink[];
};

export type NavigationItem = NavigationLink | NavigationGroup;

const products = [
    { label: "Максилин", href: "/maxilin" },
    { label: "Жидкий Максилин", href: "/product/maxilin-liquid" },
    { label: "Сухой Максилин", href: "/product/maxilin-dry" },
    { label: "Максилин Триллион", href: "/maxilin/superprobiotic" },
    { label: "L-Аргинин", href: "/l-arginine" },
    { label: "Как работает", href: "/maxilin/how-it-works" },
    { label: "Наука", href: "/maxilin/science" },
    { label: "Кишечник и микробиом", href: "/maxilin/gut-health" },
] as const satisfies readonly NavigationLink[];

const partnership = [
    { label: "Бизнес с EnergyMax", href: "/business" },
    { label: "Маркетинг-план", href: "/business#marketing-plan" },
    { label: "Партнёрские пакеты", href: "/business#packages" },
    { label: "Наставничество", href: "/mentorship" },
    { label: "Стать партнёром", href: "/business#registration" },
] as const satisfies readonly NavigationLink[];

const information = [
    { label: "Информация", href: "/info" },
    { label: "Документы", href: "/docs" },
    { label: "Вопросы и ответы", href: "/faq" },
    { label: "Блог", href: "/blog" },
    { label: "Доставка и оплата", href: "/delivery" },
    { label: "Публичная оферта", href: "/offer" },
    { label: "Политика конфиденциальности", href: "/policy" },
] as const satisfies readonly NavigationLink[];

export const headerNavigation: readonly NavigationItem[] = [
    { label: "Каталог", href: "/product" },
    { label: "О продукции", links: products },
    { label: "Обо мне", href: "/about" },
    { label: "Партнёрство", links: partnership },
    { label: "Информация", links: information },
];

export const partnerLink: NavigationLink = { label: "Стать партнёром", href: "/business" };

export const footerNavigation: readonly NavigationGroup[] = [
    { label: "Магазин", links: [
        { label: "Каталог", href: "/product" },
        { label: "Корзина", href: "/cart" },
        { label: "Доставка и оплата", href: "/delivery" },
        { label: "FAQ", href: "/faq" },
    ] },
    { label: "Продукция", links: [...products, { label: "Документы", href: "/docs" }] },
    { label: "Партнёрство", links: [{ label: "Обо мне", href: "/about" }, ...partnership] },
    { label: "Информация", links: [
        ...information,
        { label: "Контакты", href: "#footer" },
    ] },
];