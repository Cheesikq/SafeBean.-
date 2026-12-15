import { pgTable, uuid, varchar, timestamp, boolean, integer, text } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    username: varchar('username', { length: 15 }).notNull().unique(),
    role: varchar('role', { length: 20 }).default('user').notNull(),
    avatarUrl: varchar('avatar_url', { length: 255 }),
    isApproved: boolean('is_approved').default(false).notNull(),
    twoFactorSecret: varchar('two_factor_secret', { length: 255 }),
    twoFactorEnabled: boolean('two_factor_enabled').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    saveHistory: boolean('save_history').default(true).notNull(),
    showThumbnail: boolean('show_thumbnail').default(true).notNull(),
});

export const files = pgTable('files', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    shortId: varchar('short_id', { length: 10 }).notNull().unique(),
    originalName: varchar('original_name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    size: integer('size').notNull(),
    passwordHash: varchar('password_hash', { length: 255 }),
    expiresAt: timestamp('expires_at'),
    maxDownloads: integer('max_downloads'),
    downloadCount: integer('download_count').default(0).notNull(),
    accessType: varchar('access_type', { length: 20 }).default('public').notNull(),
    storagePath: text('storage_path').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const securityLogs = pgTable('security_logs', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id),
    ipAddress: varchar('ip_address', { length: 45 }).notNull(),
    action: varchar('action', { length: 50 }).notNull(),
    details: text('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const texts = pgTable('texts', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    shortId: varchar('short_id', { length: 10 }).notNull().unique(),
    title: varchar('title', { length: 255 }),
    content: text('content').notNull(),
    syntax: varchar('syntax', { length: 50 }).default('text').notNull(),
    passwordHash: varchar('password_hash', { length: 255 }),
    accessType: varchar('access_type', { length: 20 }).default('public').notNull(),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});