import { FastifyPluginAsync } from 'fastify';
import { generateSecret, verify, generateURI } from 'otplib';
import qrcode from 'qrcode';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { authMiddleware } from '../middlewares/auth.js';

export const twoFactorRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/status', { preHandler: [authMiddleware] }, async (request) => {
        const user = (request as any).user;
        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));
        return { enabled: dbUser.twoFactorEnabled };
    });

    fastify.post('/setup', { preHandler: [authMiddleware] }, async (request, reply) => {
        const user = (request as any).user;
        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));

        if (dbUser.twoFactorEnabled) {
            return reply.status(400).send({ error: '2FA уже включена' });
        }

        const secret = generateSecret();

        await db.update(users)
            .set({ twoFactorSecret: secret })
            .where(eq(users.id, user.id));

        const otpauth = generateURI({ issuer: 'FileHosting', label: dbUser.email, secret });
        const qrCodeDataUrl = await qrcode.toDataURL(otpauth);

        return { secret, qrCodeDataUrl };
    });

    fastify.post('/verify', { preHandler: [authMiddleware] }, async (request, reply) => {
        const { code } = request.body as { code: string };
        if (!code) return reply.status(400).send({ error: 'Требуется код' });

        const user = (request as any).user;
        const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));
        if (!dbUser.twoFactorSecret) return reply.status(400).send({ error: '2FA не настроена' });

        const result = await verify({ secret: dbUser.twoFactorSecret, token: code });
        if (!result.valid) return reply.status(400).send({ error: 'Неверный код' });

        await db.update(users)
            .set({ twoFactorEnabled: true })
            .where(eq(users.id, user.id));

        return { message: '2FA включена' };
    });

    fastify.post('/disable', { preHandler: [authMiddleware] }, async (request) => {
        const user = (request as any).user;
        await db.update(users)
            .set({ twoFactorEnabled: false, twoFactorSecret: null })
            .where(eq(users.id, user.id));
        return { message: '2FA отключена' };
    });
};