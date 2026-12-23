"use client";

import { useState, useRef } from "react";
import { Upload, X, Image as ImageIcon, Loader } from "lucide-react";

interface ImageUploaderProps {
    images: { src: string; alt: string }[];
    onChange: (images: { src: string; alt: string }[]) => void;
    onUploadingChange?: (uploading: boolean) => void;
}

export default function ImageUploader({ images, onChange, onUploadingChange }: ImageUploaderProps) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [replaceIndex, setReplaceIndex] = useState<number | null>(null);

    const uploadFiles = async (files: File[], replacement: number | null) => {
        if (!files.length) return;
        if (replacement !== null && files.length !== 1 || replacement === null && images.length + files.length > 4) {
            setError('Можно добавить не более четырёх изображений.');
            onUploadingChange?.(true);
            return;
        }

        // Проверка типа файла на клиенте
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (files.some(file => !allowedTypes.includes(file.type))) {
            setError('Недопустимый тип файла. Разрешены: JPG, PNG, WEBP');
            onUploadingChange?.(true);
            return;
        }

        // Проверка размера (макс 4MB)
        const maxSize = 4 * 1024 * 1024;
        if (files.some(file => file.size > maxSize || file.size === 0)) {
            setError('Файл слишком большой. Максимум 4MB');
            onUploadingChange?.(true);
            return;
        }

        setError("");
        setUploading(true);
        onUploadingChange?.(true);

        try {
            let next = [...images];
            for (const [index, file] of files.entries()) {
                const formData = new FormData();
                formData.append('file', file);
                const response = await fetch('/api/upload', { method: 'POST', body: formData });
                const data = await response.json();
                if (!response.ok || !data.success || typeof data.url !== 'string') throw new Error(data.error || 'Ошибка загрузки');
                if (replacement !== null && index === 0) next[replacement] = { ...next[replacement], src: data.url };
                else next = [...next, { src: data.url, alt: '' }];
            }
            onChange(next);
            onUploadingChange?.(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка загрузки файла');
        } finally {
            setUploading(false);
            setReplaceIndex(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        void uploadFiles(Array.from(e.target.files || []), replaceIndex);
    };

    const move = (from: number, to: number) => {
        const next = [...images];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        onChange(next);
    };

    return (
        <div className="space-y-2" aria-busy={uploading}>
            {error && (
                <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-3 py-2 rounded-lg text-sm">
                    {error}
                    <button type="button" className="ml-3 underline" onClick={() => { setError(''); onUploadingChange?.(false); }}>Отменить неудачную загрузку</button>
                </div>
            )}

            {images.length > 4 && <p>Существующая галерея содержит более четырёх изображений; они сохранены. Новые изображения можно добавить после сокращения галереи.</p>}
            {images.map((image, index) => <div key={`${index}-${image.src}`} className="rounded border p-3 space-y-2" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!uploading) void uploadFiles(Array.from(e.dataTransfer.files), index); }}>
                <p className="font-semibold">{index === 0 ? 'Главное изображение' : `Дополнительное изображение ${index}`}</p>
                <img src={image.src} alt={image.alt} className="h-32 object-contain" />
                <input disabled={uploading} aria-label="Описание изображения" className="w-full border p-2" value={image.alt} onChange={e => onChange(images.map((item, i) => i === index ? { ...item, alt: e.target.value } : item))} />
                <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={uploading} onClick={() => { setReplaceIndex(index); fileInputRef.current?.click(); }}>Заменить</button>
                    <button type="button" disabled={uploading || index === 0} onClick={() => move(index, 0)}>Главное</button>
                    <button type="button" disabled={uploading || index === 0} onClick={() => move(index, index - 1)}>↑</button>
                    <button type="button" disabled={uploading || index === images.length - 1} onClick={() => move(index, index + 1)}>↓</button>
                    <button type="button" disabled={uploading} onClick={() => onChange(images.filter((_, i) => i !== index))} aria-label="Удалить изображение"><X className="w-4 h-4" /></button>
                    {index === 0 && <span>Главное изображение</span>}
                </div>
            </div>)}
            <button type="button" disabled={uploading || images.length >= 4} onClick={() => { setReplaceIndex(null); fileInputRef.current?.click(); }} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!uploading && images.length < 4) void uploadFiles(Array.from(e.dataTransfer.files), null); }} className="flex gap-2 items-center rounded border p-3">
                {uploading ? <Loader className="animate-spin" /> : <ImageIcon />} {uploading ? 'Загрузка...' : 'Добавить изображения'} <Upload className="w-4 h-4" />
            </button>
            <p className="text-xs text-gray-500">Перетащите файл на изображение для замены или на кнопку добавления. Удаление из галереи не удаляет файл из хранилища; очистка неиспользуемых файлов будет добавлена после проверки ссылок.</p>

            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={replaceIndex === null}
                onChange={handleFileChange}
                className="hidden"
            />
        </div>
    );
}
