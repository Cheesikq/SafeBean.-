import { FastifyPluginAsync } from 'fastify';
import { db } from '../db/index.js';
import { files, securityLogs, users } from '../db/schema.js';
import { authMiddleware } from '../middlewares/auth.js';
import { eq, isNotNull, and } from 'drizzle-orm';
import { fileTypeFromBuffer } from 'file-type';
import argon2 from 'argon2';
import crypto from 'crypto';
import path from 'path';
import { nextcloudClient } from '../utils/webdav.js';
import { uploadRateLimit } from '../middlewares/rateLimit.js';

export const fileRoutes: FastifyPluginAsync = async (fastify) => {

    fastify.post('/upload', { preHandler: [authMiddleware, uploadRateLimit] }, async (request, reply) => {
        const data = await request.file();
        if (!data) return reply.status(400).send({ error: 'Файл не предоставлен' });
        if (data.file.truncated) return reply.status(400).send({ error: 'Файл слишком большой (максимум 50МБ)' });

        const buffer = await data.toBuffer();
        const fileType = await fileTypeFromBuffer(buffer);

        const forbiddenExts = ['.exe', '.bat', '.cmd', '.sh', '.msi', '.com'];
        const ext = path.extname(data.filename).toLowerCase();
        if (forbiddenExts.includes(ext)) return reply.status(400).send({ error: 'Запрещенный тип файла' });

        const shortId = crypto.randomBytes(3).toString('hex');
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const remotePath = `/${timestamp}_${shortId}${ext}`;

        await nextcloudClient.putFileContents(remotePath, buffer, { overwrite: true });

        const fields = data.fields as any;
        const password = fields.password?.value;

        if (password && (password.length < 4 || password.length > 15)) {
            return reply.status(400).send({ error: 'Пароль должен быть от 4 до 15 символов' });
        }
        const passwordHash = password ? await argon2.hash(password) : null;

        const maxDownloads = fields.maxDownloads?.value ? parseInt(fields.maxDownloads.value) : null;
        const accessType = fields.accessType?.value || 'public';
        const expiresInMinutes = fields.expiresInMinutes?.value ? parseInt(fields.expiresInMinutes.value) : null;
        const saveHistory = fields.saveHistory?.value === 'true';
        const showThumbnail = fields.showThumbnail?.value === 'true';

        let expiresAt = null;
        if (expiresInMinutes) {
            expiresAt = new Date();
            expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
        }

        const user = (request as any).user;

        await db.update(users).set({ saveHistory, showThumbnail }).where(eq(users.id, user.id));

        const [newFile] = await db.insert(files).values({
            userId: user.id,
            shortId,
            originalName: data.filename,
            mimeType: fileType?.mime || 'application/octet-stream',
            size: buffer.length,
            passwordHash,
            maxDownloads,
            accessType,
            expiresAt,
            storagePath: remotePath,
        }).returning();

        await db.insert(securityLogs).values({
            userId: user.id,
            ipAddress: request.ip,
            action: 'FILE_UPLOAD',
            details: `Файл: ${data.filename}, размер: ${buffer.length} байт, MIME: ${fileType?.mime || 'unknown'}`,
        });

        return { message: 'Файл успешно загружен', file: { shortId: newFile.shortId } };
    });

    fastify.get('/my-history', { preHandler: [authMiddleware] }, async (request) => {
        const user = (request as any).user;
        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));

        if (!dbUser.saveHistory) {
            return { history: [] };
        }

        const history = await db.select({
            id: files.id,
            shortId: files.shortId,
            originalName: files.originalName,
            mimeType: files.mimeType,
            size: files.size,
            createdAt: files.createdAt,
            downloadCount: files.downloadCount,
            maxDownloads: files.maxDownloads,
            expiresAt: files.expiresAt,
            accessType: files.accessType,
            hasPassword: isNotNull(files.passwordHash)
        }).from(files).where(eq(files.userId, user.id));

        return { history };
    });

    fastify.get('/info/:shortId', async (request, reply) => {
        const { shortId } = request.params as { shortId: string };

        const [file] = await db.select({
            id: files.id,
            originalName: files.originalName,
            mimeType: files.mimeType,
            size: files.size,
            createdAt: files.createdAt,
            hasPassword: isNotNull(files.passwordHash),
            accessType: files.accessType,
            username: users.username
        })
            .from(files)
            .leftJoin(users, eq(files.userId, users.id))
            .where(eq(files.shortId, shortId));

        if (!file) return reply.status(404).send({ error: 'Файл не найден' });
        if (file.accessType === 'auth' && !request.headers.authorization) {
            return reply.status(401).send({ error: 'Требуется авторизация' });
        }

        return { file };
    });

    fastify.get('/preview/:shortId', async (request, reply) => {
        const { shortId } = request.params as { shortId: string };
        const { password } = request.query as { password?: string };
        const [file] = await db.select().from(files).where(eq(files.shortId, shortId));

        if (!file) return reply.status(404).send({ error: 'Файл не найден' });

        if (file.passwordHash) {
            if (!password) return reply.status(401).send({ error: 'Требуется пароль' });
            const valid = await argon2.verify(file.passwordHash, password);
            if (!valid) return reply.status(403).send({ error: 'Неверный пароль' });
        }

        // если пароль введен корректно, то будет разрешен доступ к контенту
        if (!file.mimeType.startsWith('image/')) {
            return reply.status(400).send({ error: 'Превью только для картинок' });
        }

        try {
            const buffer = await nextcloudClient.getFileContents(file.storagePath) as Buffer;
            return reply.header('Content-Type', file.mimeType).send(buffer);
        } catch {
            return reply.status(404).send({ error: 'Ошибка чтения файла' });
        }
    });

    fastify.delete('/:shortId', { preHandler: [authMiddleware] }, async (request, reply) => {
        const { shortId } = request.params as { shortId: string };
        const user = (request as any).user;

        const [file] = await db.select().from(files).where(eq(files.shortId, shortId));
        if (!file) return reply.status(404).send({ error: 'Файл не найден' });

        if (file.userId !== user.id && user.role !== 'admin') {
            return reply.status(403).send({ error: 'Нет прав на удаление' });
        }

        try {
            await nextcloudClient.deleteFile(file.storagePath);
        } catch (err) {
            fastify.log.warn(`Файл не найден в Nextcloud: ${file.storagePath}, удаляем только из БД`);
        }

        await db.delete(files).where(eq(files.id, file.id));

        await db.insert(securityLogs).values({
            userId: user.id,
            ipAddress: request.ip,
            action: 'FILE_DELETE',
            details: `Удален файл: ${file.originalName} (shortId: ${shortId})`,
        });

        return { message: 'Файл удален' };
    });

    fastify.get('/:shortId', async (request, reply) => {
        const { shortId } = request.params as { shortId: string };
        const query = request.query as { password?: string; preview?: string };

        const [file] = await db.select().from(files).where(eq(files.shortId, shortId));
        if (!file) return reply.status(404).send({ error: 'Файл не найден' });

        if (file.expiresAt && new Date() > file.expiresAt) {
            return reply.status(410).send({ error: 'Срок действия файла истек' });
        }

        if (file.maxDownloads !== null && file.downloadCount >= file.maxDownloads) {
            return reply.status(410).send({ error: 'Достигнут лимит скачиваний' });
        }

        if (file.accessType === 'auth') {
            const authHeader = request.headers.authorization;
            if (!authHeader) return reply.status(401).send({ error: 'Требуется авторизация' });
        }

        if (file.passwordHash) {
            if (!query.password) return reply.status(401).send({ error: 'Требуется пароль' });
            const valid = await argon2.verify(file.passwordHash, query.password);
            if (!valid) return reply.status(403).send({ error: 'Неверный пароль' });
        }

        if (query.preview !== 'true') {
            await db.update(files)
                .set({ downloadCount: file.downloadCount + 1 })
                .where(eq(files.id, file.id));

            await db.insert(securityLogs).values({
                userId: file.userId,
                ipAddress: request.ip,
                action: 'FILE_DOWNLOAD',
                details: `Скачан файл: ${file.originalName} (shortId: ${shortId})`,
            });
        }

        const fileBuffer = await nextcloudClient.getFileContents(file.storagePath) as Buffer;
        const disposition = query.preview === 'true' ? 'inline' : 'attachment';

        return reply
            .header('Content-Type', file.mimeType)
            .header('Content-Disposition', `${disposition}; filename="${file.originalName}"`)
            .send(fileBuffer);
    });
};