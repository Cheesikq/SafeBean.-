import { RateLimiterMemory } from 'rate-limiter-flexible';
import { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../db/index.js';
import { securityLogs } from '../db/schema.js';

const loginLimiter = new RateLimiterMemory({ points: 5, duration: 60 });
const uploadLimiter = new RateLimiterMemory({ points: 10, duration: 60 });

export async function loginRateLimit(request: FastifyRequest, reply: FastifyReply) {
    try {
        await loginLimiter.consume(request.ip);
    } catch (rejRes) {
        await db.insert(securityLogs).values({ ipAddress: request.ip, action: 'RATE_LIMIT_LOGIN', details: 'Превышено количество попыток входа' });
        return reply.status(429).send({ error: 'Слишком много попыток входа. Попробуй позже.' });
    }
}

export async function uploadRateLimit(request: FastifyRequest, reply: FastifyReply) {
    try {
        await uploadLimiter.consume(request.ip);
    } catch (rejRes) {
        await db.insert(securityLogs).values({ ipAddress: request.ip, action: 'RATE_LIMIT_UPLOAD', details: 'Превышено количество загрузок' });
        return reply.status(429).send({ error: 'Слишком много загрузок. Попробуйте позже.' });
    }
}