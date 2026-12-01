import { FastifyRequest, FastifyReply } from 'fastify';
import { verifyToken } from '../utils/jwt.js';

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({ error: 'Unauthorized' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const payload = await verifyToken(token);
        (request as any).user = payload;
    } catch (err) {
        return reply.status(401).send({ error: 'Invalid token' });
    }
}

export async function adminMiddleware(request: FastifyRequest, reply: FastifyReply) {
    const user = (request as any).user;
    if (!user || user.role !== 'admin') {
        return reply.status(403).send({ error: 'Forbidden: Admin only' });
    }
}