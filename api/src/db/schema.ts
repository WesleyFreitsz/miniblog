import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  handle: text().notNull().unique(),
  email: text().notNull().unique(),
  passwordHash: text('password_hash').notNull(),
});

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: moment('expires_at').notNull(),
});

export const loginAttempts = pgTable('login_attempts', {
  key: text().primaryKey(),
  count: integer().notNull(),
  resetAt: moment('reset_at').notNull(),
});

export const posts = pgTable(
  'posts',
  {
    id: uuid().primaryKey().defaultRandom(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    slug: text().unique(),
    body: text().notNull(),
    tags: text().array().notNull(),
    publishedAt: moment('published_at'),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    index('posts_published_idx').on(table.publishedAt, table.id),
    index('posts_author_idx').on(table.authorId, table.updatedAt, table.id),
    index('posts_tags_idx').using('gin', table.tags),
  ],
);

export const blocks = pgTable(
  'blocks',
  {
    id: uuid().primaryKey(),
    postId: uuid('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    html: text().notNull(),
    text: text().notNull(),
  },
  (table) => [index('blocks_post_idx').on(table.postId, table.position)],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    blockId: uuid('block_id').references(() => blocks.id, { onDelete: 'set null' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    quote: text().notNull(),
    body: text().notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('comments_post_idx').on(table.postId, table.createdAt),
    index('comments_block_idx').on(table.blockId),
  ],
);
