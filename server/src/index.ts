import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import path from 'path';
import { db } from './db/index.js';
import { users } from './db/schema.js';
import { authRoutes } from './routes/auth.js';
import { fileRoutes } from './routes/files.js';
import { adminRoutes } from './routes/admin.js';
import { userRoutes } from './routes/users.js';
import { textRoutes } from './routes/texts.js';
import { twoFactorRoutes } from './routes/2fa.js';
import { authMiddleware, adminMiddleware } from './middlewares/auth.js';

const app = Fastify({ logger: true });

app.register(cors, {
    origin: ['http://localhost', 'http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
});

app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });

app.register(fastifyStatic, {
    root: path.join(process.cwd(), 'uploads'),
    prefix: '/uploads/',
});

app.register(swagger, {
    openapi: {
        info: {
            title: 'FileHosting API',
            description: 'Документация API файлового хостинга',
            version: '1.0.0',
        },
        servers: [{ url: 'http://127.0.0.1:3000' }],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
    },
});

app.register(swaggerUi, {
    routePrefix: '/docs',
});

app.register(authRoutes, { prefix: '/api/auth' });
app.register(fileRoutes, { prefix: '/api/files' });
app.register(adminRoutes, { prefix: '/api/admin' });
app.register(userRoutes, { prefix: '/api/users' });
app.register(textRoutes, { prefix: '/api/texts' });
app.register(twoFactorRoutes, { prefix: '/api/2fa' });

app.get('/', async () => {
    return { status: 'ok' };
});

app.get('/db-test', async () => {
    const allUsers = await db.select().from(users);
    return { count: allUsers.length, users: allUsers };
});

app.get('/api/protected', { preHandler: [authMiddleware] }, async (request) => {
    return { message: 'Вы вошли в систему', user: (request as any).user };
});

const start = async () => {
    try {
        await app.listen({ port: Number(process.env.PORT) || 3000, host: '::' });
    } catch (err) {
        app.log.error(err);
        process.exit(1);
    }
};

start();