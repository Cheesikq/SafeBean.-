import { FastifyPluginAsync } from 'fastify';
import { db } from '../db/index.js';
import { texts, securityLogs } from '../db/schema.js';
import { authMiddleware } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import argon2 from 'argon2';
import crypto from 'crypto';

export const textRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post('/', { preHandler: [authMiddleware] }, async (request, reply) => {
        const schema = z.object({
            title: z.string().max(255).optional(),
            content: z.string().max(10 * 1024 * 1024, 'Текст слишком большой (максимум 10МБ)'),
            syntax: z.string().default('text'),
            password: z.string().optional(),
            accessType: z.enum(['public', 'auth']).default('public'),
            expiresInMinutes: z.number().optional(),
        });

        const parsed = schema.safeParse(request.body);
        if (!parsed.success) return reply.status(400).send({ error: 'Неверные данные' });

        const { title, content, syntax, password, accessType, expiresInMinutes } = parsed.data;
        const shortId = crypto.randomBytes(4).toString('hex');
        const passwordHash = password ? await argon2.hash(password) : null;

        let expiresAt = null;
        if (expiresInMinutes) {
            expiresAt = new Date();
            expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
        }

        const user = (request as any).user;
        const [newText] = await db.insert(texts).values({
            userId: user.id,
            shortId,
            title,
            content,
            syntax,
            passwordHash,
            accessType,
            expiresAt,
        }).returning();

        await db.insert(securityLogs).values({
            userId: user.id,
            ipAddress: request.ip,
            action: 'TEXT_CREATE',
            details: `Язык: ${syntax}, длина: ${content.length} символов`,
        });

        return { message: 'Текст успешно создан', text: { shortId: newText.shortId } };
    });

    fastify.get('/:shortId', async (request, reply) => {
        const { shortId } = request.params as { shortId: string };
        const query = request.query as { password?: string };

        const [text] = await db.select().from(texts).where(eq(texts.shortId, shortId));
        if (!text) return reply.status(404).send({ error: 'Текст не найден' });

        if (text.expiresAt && new Date() > text.expiresAt) {
            return reply.status(410).send({ error: 'Срок действия истек' });
        }

        if (text.passwordHash) {
            if (!query.password) return reply.status(401).send({ error: 'Требуется пароль' });
            const valid = await argon2.verify(text.passwordHash, query.password);
            if (!valid) return reply.status(403).send({ error: 'Неверный пароль' });
        }

        await db.insert(securityLogs).values({
            userId: text.userId,
            ipAddress: request.ip,
            action: 'TEXT_VIEW',
            details: `Просмотрен текст (shortId: ${shortId})`,
        });

        return { text };
    });

    fastify.delete('/:shortId', { preHandler: [authMiddleware] }, async (request, reply) => {
        const { shortId } = request.params as { shortId: string };
        const user = (request as any).user;

        const [text] = await db.select().from(texts).where(eq(texts.shortId, shortId));
        if (!text) return reply.status(404).send({ error: 'Текст не найден' });

        if (text.userId !== user.id && user.role !== 'admin') {
            return reply.status(403).send({ error: 'Нет прав на удаление' });
        }

        await db.delete(texts).where(eq(texts.id, text.id));

        await db.insert(securityLogs).values({
            userId: user.id,
            ipAddress: request.ip,
            action: 'TEXT_DELETE',
            details: `Удален текст (shortId: ${shortId})`,
        });

        return { message: 'Текст удален' };
    });
};