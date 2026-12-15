import { FastifyPluginAsync } from 'fastify';
import { db } from '../db/index.js';
import { users, securityLogs, files, texts } from '../db/schema.js';
import { eq, desc, count } from 'drizzle-orm';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.js';
import { sql } from 'drizzle-orm';
import os from 'os';

export const adminRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.addHook('preHandler', authMiddleware);
    fastify.addHook('preHandler', adminMiddleware);

    fastify.get('/stats', async () => {
        const allUsers = await db.select({ id: users.id }).from(users);
        const allFiles = await db.select({ size: files.size, downloadCount: files.downloadCount, userId: files.userId }).from(files);
        const allTexts = await db.select({ id: texts.id }).from(texts);

        const totalSize = allFiles.reduce((acc, f) => acc + f.size, 0);
        const totalDownloads = allFiles.reduce((acc, f) => acc + f.downloadCount, 0);

        const topUserQuery = await db.select({
            userId: files.userId,
            count: count()
        }).from(files).groupBy(files.userId).orderBy(desc(count())).limit(1);

        let topUser = 'Нет данных';
        if (topUserQuery.length > 0) {
            const u = await db.select({ username: users.username }).from(users).where(eq(users.id, topUserQuery[0].userId));
            if (u.length > 0) topUser = `${u[0].username} (${topUserQuery[0].count} файлов)`;
        }

        return {
            usersCount: allUsers.length,
            filesCount: allFiles.length,
            textsCount: allTexts.length,
            totalSize,
            totalDownloads,
            avgFileSize: allFiles.length > 0 ? (totalSize / allFiles.length) : 0,
            topUser
        };
    });

    fastify.get('/pending', async () => {
        const pendingUsers = await db.select({
            id: users.id, email: users.email, username: users.username, createdAt: users.createdAt
        }).from(users).where(eq(users.isApproved, false));
        return { pendingUsers };
    });

    fastify.post('/approve/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const [updated] = await db.update(users).set({ isApproved: true }).where(eq(users.id, id)).returning();
        if (!updated) return reply.status(404).send({ error: 'Пользователь не найден' });
        return { message: 'Пользователь одобрен' };
    });

    fastify.delete('/reject/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const [deleted] = await db.delete(users).where(eq(users.id, id)).returning();
        if (!deleted) return reply.status(404).send({ error: 'Пользователь не найден' });
        return { message: 'Заявка отклонена' };
    });

    fastify.get('/users', async () => {
        const allUsers = await db.select({
            id: users.id, email: users.email, username: users.username, role: users.role, isApproved: users.isApproved, createdAt: users.createdAt
        }).from(users);
        return { users: allUsers };
    });

    fastify.patch('/users/:id/role', async (request, reply) => {
        const currentAdmin = (request as any).user;
        const { id } = request.params as { id: string };
        const { role } = request.body as { role: string };

        if (id === currentAdmin.id) return reply.status(400).send({ error: 'Вы не можете изменить свою роль' });
        if (!['user', 'admin'].includes(role)) return reply.status(400).send({ error: 'Неверная роль' });

        const [targetUser] = await db.select().from(users).where(eq(users.id, id));
        if (!targetUser) return reply.status(404).send({ error: 'Пользователь не найден' });
        if (!targetUser.isApproved) return reply.status(400).send({ error: 'Нельзя менять роль неодобренному пользователю' });

        await db.update(users).set({ role }).where(eq(users.id, id));
        return { message: 'Роль обновлена' };
    });

    fastify.delete('/users/:id', async (request, reply) => {
        const currentAdmin = (request as any).user;
        const { id } = request.params as { id: string };

        if (id === currentAdmin.id) return reply.status(400).send({ error: 'Вы не можете удалить себя' });

        const [deleted] = await db.delete(users).where(eq(users.id, id)).returning();
        if (!deleted) return reply.status(404).send({ error: 'Пользователь не найден' });
        return { message: 'Пользователь удален' };
    });

    fastify.get('/logs', async (request) => {
        const { page = '1' } = request.query as { page?: string };
        const limit = 20;
        const offset = (parseInt(page) - 1) * limit;

        const logs = await db.select({
            id: securityLogs.id,
            action: securityLogs.action,
            ipAddress: securityLogs.ipAddress,
            details: securityLogs.details,
            createdAt: securityLogs.createdAt,
            username: users.username,
            email: users.email
        })
            .from(securityLogs)
            .leftJoin(users, eq(securityLogs.userId, users.id))
            .orderBy(desc(securityLogs.createdAt))
            .limit(limit)
            .offset(offset);

        const totalCount = await db.select({ value: count() }).from(securityLogs);
        const totalPages = Math.ceil(totalCount[0].value / limit) || 1;

        return { logs, totalPages };
    });

    fastify.get('/analytics', async () => {
        const uptime = process.uptime();
        const memory = process.memoryUsage();

        // потребление CPU процессом Node.js (%)
        const cpuUsage = process.cpuUsage();
        const cpuTotal = cpuUsage.user + cpuUsage.system;
        const cpuPercent = (cpuTotal / 1000000) % 100; // Примерный процент

        // Размер БД/файлов
        const dbSizeQuery = await db.execute(sql`SELECT pg_database_size(current_database()) as size`);
        const dbSize = Number(dbSizeQuery[0].size) || 0;
        const allFiles = await db.select({ size: files.size }).from(files);
        const totalFilesSize = allFiles.reduce((acc, f) => acc + f.size, 0);

        // Статистика
        const actionCounts = await db.select({ action: securityLogs.action, count: count() }).from(securityLogs).groupBy(securityLogs.action);
        const activityByDay = await db.select({ date: sql<string>`DATE(${securityLogs.createdAt})`.as('date'), count: count() }).from(securityLogs).groupBy(sql`DATE(${securityLogs.createdAt})`).orderBy(sql`DATE(${securityLogs.createdAt})`);

        return {
            system: {
                uptime,
                memoryUsed: memory.heapUsed,
                memoryTotal: memory.heapTotal,
                cpuPercent,
            },
            database: { sizeBytes: dbSize, filesSizeBytes: totalFilesSize },
            actions: actionCounts,
            activityByDay
        };
    });

    fastify.get('/logs/download', async (request, reply) => {
        const logs = await db.select({
            id: securityLogs.id,
            action: securityLogs.action,
            ipAddress: securityLogs.ipAddress,
            details: securityLogs.details,
            createdAt: securityLogs.createdAt,
            username: users.username,
            email: users.email
        })
            .from(securityLogs)
            .leftJoin(users, eq(securityLogs.userId, users.id))
            .orderBy(desc(securityLogs.createdAt));

        const logText = logs.map(l =>
            `[${l.createdAt}] ACTION: ${l.action} | IP: ${l.ipAddress} | USER: ${l.username || 'Unknown'} (${l.email || 'N/A'}) | DETAILS: ${l.details}`
        ).join('\n');

        const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `logs_${dateStr}.log`;

        return reply
            .header('Content-Type', 'text/plain')
            .header('Content-Disposition', `attachment; filename="${filename}"`)
            .send(logText);
    });
};