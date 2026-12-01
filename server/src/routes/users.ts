import { FastifyPluginAsync } from 'fastify';
import { db } from '../db/index.js';
import { users, files, texts } from '../db/schema.js';
import { authMiddleware } from '../middlewares/auth.js';
import { eq, and, ne } from 'drizzle-orm';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import argon2 from 'argon2';


export const userRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post('/avatar', { preHandler: [authMiddleware] }, async (request, reply) => {
        const data = await request.file();
        if (!data) return reply.status(400).send({ error: 'Файл не предоставлен' });

        const buffer = await data.toBuffer();
        if (buffer.length > 5 * 1024 * 1024) {
            return reply.status(400).send({ error: 'Аватарка слишком большая (максимум 5МБ)' });
        }

        const fileType = await fileTypeFromBuffer(buffer);
        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!fileType || !allowedMimes.includes(fileType.mime)) {
            return reply.status(400).send({ error: 'Неверный формат. Разрешены только JPG, PNG, WEBP, GIF' });
        }

        const user = (request as any).user;
        const filename = `${user.id}.webp`;
        const savePath = path.join(process.cwd(), 'uploads', 'avatars', filename);

        await fs.mkdir(path.dirname(savePath), { recursive: true });

        const isGif = fileType.mime === 'image/gif';
        const metadata = await sharp(buffer).metadata();

        if ((metadata.width && metadata.width > 256) || (metadata.height && metadata.height > 256)) {
            return reply.status(400).send({ error: 'Разрешение не должно превышать 256x256' });
        }

        await sharp(buffer, { animated: isGif })
            .resize(256, 256, { fit: 'cover' })
            .webp({ quality: 80 })
            .toFile(savePath);

        const avatarUrl = `/uploads/avatars/${filename}`;
        await db.update(users).set({ avatarUrl }).where(eq(users.id, user.id));

        return { message: 'Аватарка обновлена', avatarUrl };
    });

    fastify.patch('/profile', { preHandler: [authMiddleware] }, async (request, reply) => {
        const schema = z.object({
            username: z.string().min(4).max(15).optional(),
            oldPassword: z.string().optional(),
            newPassword: z.string().min(6).optional(),
        }).refine(data => {
            if (data.newPassword && !data.oldPassword) return false;
            return true;
        }, { message: "Для смены пароля нужен текущий пароль" });

        const parsed = schema.safeParse(request.body);
        if (!parsed.success) return reply.status(400).send({ error: 'Неверные данные' });

        const { username, oldPassword, newPassword } = parsed.data;
        const user = (request as any).user;

        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));
        if (!dbUser) return reply.status(404).send({ error: 'Пользователь не найден' });

        if (username) {
            if (['admin', 'root', 'system'].includes(username.toLowerCase())) {
                return reply.status(400).send({ error: 'Зарезервированное имя' });
            }
            const existing = await db.select().from(users).where(
                and(eq(users.username, username), ne(users.id, user.id))
            );
            if (existing.length > 0) return reply.status(400).send({ error: 'Никнейм уже занят' });

            await db.update(users).set({ username }).where(eq(users.id, user.id));
        }

        if (oldPassword && newPassword) {
            const valid = await argon2.verify(dbUser.passwordHash, oldPassword);
            if (!valid) return reply.status(401).send({ error: 'Неверный старый пароль' });

            const newHash = await argon2.hash(newPassword);
            await db.update(users).set({ passwordHash: newHash }).where(eq(users.id, user.id));
        }

        return { message: 'Профиль обновлен' };
    });

    fastify.get('/stats', { preHandler: [authMiddleware] }, async (request) => {
        const user = (request as any).user;

        // Статистика по файлам
        const userFiles = await db.select({
            downloadCount: files.downloadCount,
            size: files.size,
            mimeType: files.mimeType
        }).from(files).where(eq(files.userId, user.id));

        const totalDownloads = userFiles.reduce((acc, f) => acc + f.downloadCount, 0);
        const totalSize = userFiles.reduce((acc, f) => acc + f.size, 0);

        // Любимый формат файлов
        const mimeCounts: Record<string, number> = {};
        userFiles.forEach(f => {
            const ext = f.mimeType.split('/')[1] || 'unknown';
            mimeCounts[ext] = (mimeCounts[ext] || 0) + 1;
        });
        let favoriteFormat = 'Нет данных';
        let maxMimeCount = 0;
        for (const [ext, count] of Object.entries(mimeCounts)) {
            if (count > maxMimeCount) {
                maxMimeCount = count;
                favoriteFormat = ext.toUpperCase();
            }
        }

        // Статистика по текстам
        const userTexts = await db.select({
            content: texts.content,
            syntax: texts.syntax
        }).from(texts).where(eq(texts.userId, user.id));

        const totalChars = userTexts.reduce((acc, t) => acc + t.content.length, 0);

        // Любимый язык (исключая обычный текст)
        const syntaxCounts: Record<string, number> = {};
        userTexts.forEach(t => {
            if (t.syntax !== 'text') {
                syntaxCounts[t.syntax] = (syntaxCounts[t.syntax] || 0) + 1;
            }
        });
        let favoriteLanguage = 'Нет данных';
        let maxSyntaxCount = 0;
        for (const [lang, count] of Object.entries(syntaxCounts)) {
            if (count > maxSyntaxCount) {
                maxSyntaxCount = count;
                favoriteLanguage = lang.toUpperCase();
            }
        }

        return {
            filesCount: userFiles.length,
            totalDownloads,
            totalSizeBytes: totalSize,
            textsCount: userTexts.length,
            totalChars,
            favoriteLanguage,
            favoriteFormat
        };
    });

    fastify.delete('/profile', { preHandler: [authMiddleware] }, async (request, reply) => {
        const user = (request as any).user;
        await db.delete(users).where(eq(users.id, user.id));
        return { message: 'Аккаунт удален' };
    });

};