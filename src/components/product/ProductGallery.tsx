"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

interface Props {
    images: { src: string; alt: string }[];
    heroTag?: string | null;
}

export default function ProductGallery({ images, heroTag }: Props) {
    const [activeIdx, setActiveIdx] = useState(0);
    const [fullscreen, setFullscreen] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);
    const startX = useRef<number | null>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const index = Math.min(activeIdx, Math.max(images.length - 1, 0));
    const active = images[index];
    const select = (next: number) => {
        if (!images.length) return;
        setLoaded(false);
        setFailed(false);
        setActiveIdx((next + images.length) % images.length);
    };

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (fullscreen && !dialog.open) dialog.showModal();
        if (!fullscreen && dialog.open) dialog.close();
    }, [fullscreen]);

    return (
        <div className="flex flex-col gap-4">
            <div className="relative aspect-square rounded-2xl bg-[#F4F7F5] overflow-hidden border border-gray-100 flex items-center justify-center" onTouchStart={e => { startX.current = e.touches[0].clientX; }} onTouchEnd={e => { if (startX.current !== null) { const delta = e.changedTouches[0].clientX - startX.current; if (Math.abs(delta) > 50) select(index + (delta < 0 ? 1 : -1)); startX.current = null; } }}>
                {heroTag && (
                    <span className="absolute top-6 left-6 bg-[#D4AF37] text-white text-[10px] font-bold uppercase px-4 py-2 rounded-full z-10 shadow-lg">
            {heroTag}
          </span>
                )}

                {active?.src && !failed ? <button type="button" className="absolute inset-0 w-full" onClick={() => setFullscreen(true)} aria-label="Увеличить изображение">
                    {!loaded && <span className="absolute inset-0 flex items-center justify-center text-sm text-gray-500">Загрузка изображения…</span>}
                    <Image key={active.src} src={active.src} alt={active.alt} fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain p-6" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
                </button> : (
                    <span className="text-sm text-gray-500">Изображение отсутствует</span>
                )}
                {images.length > 1 && <div className="absolute bottom-3 right-3 z-10 flex gap-2"><button type="button" aria-label="Предыдущее изображение" className="rounded-full bg-white px-4 py-2" onClick={() => select(index - 1)}>‹</button><button type="button" aria-label="Следующее изображение" className="rounded-full bg-white px-4 py-2" onClick={() => select(index + 1)}>›</button></div>}
            </div>

            {/* Миниатюры (Thumbnails) */}
            {images.length > 1 && (
                <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar justify-center md:justify-start">
                    {images.map((img, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => select(idx)}
                            aria-label={`Изображение ${idx + 1}: ${img.alt}`}
                            aria-pressed={index === idx}
                            className={`relative w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all shrink-0 ${
                                index === idx
                                    ? "border-[#21AA57] bg-white shadow-md scale-105"
                                    : "border-transparent bg-gray-50 opacity-60 hover:opacity-100"
                            }`}
                        >
                            <Image
                                src={img.src}
                                alt=""
                                fill
                                sizes="80px"
                                className="object-contain p-2"
                            />
                        </button>
                    ))}
                </div>
            )}
            <dialog ref={dialogRef} onClose={() => setFullscreen(false)} onKeyDown={e => { if (e.key === 'ArrowLeft') select(index - 1); if (e.key === 'ArrowRight') select(index + 1); }} aria-label="Просмотр изображения товара" className="m-auto h-[90dvh] w-[95vw] max-w-5xl rounded-2xl bg-white p-4 backdrop:bg-black/70">
                <button type="button" autoFocus onClick={() => setFullscreen(false)} className="absolute right-4 top-4 z-10 rounded-full bg-white p-3" aria-label="Закрыть">✕</button>
                {active?.src && <Image key={active.src} src={active.src} alt={active.alt} fill sizes="95vw" className="object-contain p-12" />}
                {images.length > 1 && <div className="absolute bottom-4 right-4 z-10 flex gap-2"><button type="button" onClick={() => select(index - 1)} className="rounded-full bg-white px-4 py-2" aria-label="Предыдущее изображение">‹</button><button type="button" onClick={() => select(index + 1)} className="rounded-full bg-white px-4 py-2" aria-label="Следующее изображение">›</button></div>}
            </dialog>
        </div>
    );
}