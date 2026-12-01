import { FastifyPluginAsync } from 'fastify';
import argon2 from 'argon2';
import { db } from '../db/index.js';
import { users, securityLogs } from '../db/schema.js';
import { eq, count } from 'drizzle-orm';
import { z } from 'zod';
import { signToken } from '../utils/jwt.js';
import { loginRateLimit } from '../middlewares/rateLimit.js';
import { verify as verifyOtp, generate } from 'otplib';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post('/register', async (request, reply) => {
        const schema = z.object({
            email: z.string().email(),
            password: z.string().min(6),
        });

        const parsed = schema.safeParse(request.body);
        if (!parsed.success) return reply.status(400).send({ error: 'Неверные данные' });

        const { email, password } = parsed.data;

        const existing = await db.select().from(users).where(eq(users.email, email));
        if (existing.length > 0) return reply.status(400).send({ error: 'Email уже занят' });

        const passwordHash = await argon2.hash(password);
        const userCount = await db.select({ value: count() }).from(users);
        const isFirstUser = userCount[0].value === 0;

        const username = `User${Math.floor(10000 + Math.random() * 90000)}`;

        const [newUser] = await db.insert(users).values({
            email,
            passwordHash,
            username,
            role: isFirstUser ? 'admin' : 'user',
            isApproved: isFirstUser,
        }).returning();

        return { message: 'Успешная регистрация', user: { id: newUser.id, username: newUser.username } };
    });

    fastify.post('/login', { preHandler: [loginRateLimit] }, async (request, reply) => {
        const schema = z.object({
            email: z.string().email(),
            password: z.string(),
            code: z.string().optional(),
        });

        const parsed = schema.safeParse(request.body);
        if (!parsed.success) return reply.status(400).send({ error: 'Неверные данные' });

        const { email, password, code } = parsed.data;

        const [user] = await db.select().from(users).where(eq(users.email, email));
        if (!user) {
            await db.insert(securityLogs).values({ ipAddress: request.ip, action: 'FAILED_LOGIN', details: `Email не найден: ${email}` });
            return reply.status(401).send({ error: 'Неверные учетные данные' });
        }

        const valid = await argon2.verify(user.passwordHash, password);
        if (!valid) {
            await db.insert(securityLogs).values({ userId: user.id, ipAddress: request.ip, action: 'FAILED_LOGIN', details: 'Неверный пароль' });
            return reply.status(401).send({ error: 'Неверные учетные данные' });
        }

        if (!user.isApproved) return reply.status(403).send({ error: 'Аккаунт ожидает одобрения' });

        if (user.twoFactorEnabled) {
            if (!code) return reply.status(401).send({ error: 'Требуется код 2FA' });

            const cleanCode = code.toString().trim();
            const cleanSecret = user.twoFactorSecret!.trim();

            const expectedCode = await generate({ secret: cleanSecret });

            console.log('--- ПРОВЕРКА 2FA ---');
            console.log('Введенный код:', cleanCode);
            console.log('Сервер ожидает код:', expectedCode);

            try {
                const result: any = await verifyOtp({
                    secret: cleanSecret,
                    token: cleanCode,
                    window: 1
                } as any);

                const isValid = result === true || (result && result.valid === true);

                if (!isValid) {
                    return reply.status(401).send({ error: 'Неверный код 2FA' });
                }
            } catch (e) {
                console.error('Ошибка 2FA:', e);
                return reply.status(500).send({ error: 'Внутренняя ошибка сервера' });
            }
        }

        const token = await signToken({ id: user.id, role: user.role });

        return { token, user: { id: user.id, username: user.username, role: user.role, avatarUrl: user.avatarUrl } };
    });
};