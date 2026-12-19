import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { getAuthorization, requireSameOrigin } from '@/lib/auth/authorization';

function privateJson(body: unknown, init?: ResponseInit) {
    return NextResponse.json(body, { ...init, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
    try {
        const authorization = await getAuthorization();

        // Проверка: только админы могут загружать изображения
        if (!authorization.ok || authorization.user.role !== 'ADMIN') {
            return privateJson(
                { success: false, error: 'Доступ запрещен' },
                { status: authorization.ok ? 403 : authorization.status }
            );
        }

        if (!requireSameOrigin(req)) {
            return privateJson({ success: false, error: 'Доступ запрещен' }, { status: 403 });
        }

        const maxSize = 5 * 1024 * 1024; // 5MB
        // Multipart содержит заголовки и границы; проверка Content-Length не заменяет проверку файла.
        // Без достоверного Content-Length тело разбирается до проверки фактического размера файла.
        const contentLength = req.headers.get('content-length');
        if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxSize + 64 * 1024)) {
            return privateJson({ success: false, error: 'Слишком большой или некорректный запрос' }, { status: 400 });
        }

        const formData = await req.formData().catch(() => null);
        const file = formData?.get('file');

        if (!file || typeof file === 'string' || formData?.getAll('file').length !== 1) {
            return privateJson(
                { success: false, error: 'Файл не найден' },
                { status: 400 }
            );
        }

        // Проверка типа файла
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            return privateJson(
                { success: false, error: 'Недопустимый тип файла. Разрешены: JPG, PNG, WEBP, GIF' },
                { status: 400 }
            );
        }

        // Проверка размера (макс 5MB)
        if (file.size === 0 || file.size > maxSize) {
            return privateJson(
                { success: false, error: 'Файл слишком большой. Максимум 5MB' },
                { status: 400 }
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const jpeg = buffer.length >= 3 && buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
        const png = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
        const gif = buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6));
        const webp = buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
        const extension = (file.type === 'image/jpeg' || file.type === 'image/jpg') && jpeg ? 'jpg'
            : file.type === 'image/png' && png ? 'png'
            : file.type === 'image/gif' && gif ? 'gif'
            : file.type === 'image/webp' && webp ? 'webp' : null;
        if (!extension) {
            return privateJson({ success: false, error: 'Содержимое файла не соответствует типу изображения' }, { status: 400 });
        }
        const fileName = `${randomUUID()}.${extension}`;

        // Путь к папке uploads в public
        const uploadDir = join(process.cwd(), 'public', 'uploads');

        // Создаем папку если её нет
        await mkdir(uploadDir, { recursive: true });

        // Конвертируем файл в Buffer и сохраняем
        const filePath = join(uploadDir, fileName);

        await writeFile(filePath, buffer, { flag: 'wx' });

        // Возвращаем публичный URL
        const publicUrl = `/uploads/${fileName}`;

        return privateJson({
            success: true,
            url: publicUrl,
            fileName: fileName,
        });

    } catch {
        console.error('Ошибка загрузки файла');
        return privateJson(
            { success: false, error: 'Ошибка сервера' },
            { status: 500 }
        );
    }
}
