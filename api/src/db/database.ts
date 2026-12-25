import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { drizzle as drizzlePool } from 'drizzle-orm/node-postgres';
import { migrate as migratePool } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';
import { config } from '../config.js';

export type Database = PgDatabase<PgQueryResultHKT, Record<string, never>>;

interface Connection {
  db: Database;
  close: () => Promise<void>;
}

const CONNECTION = Symbol('CONNECTION');
export const DATABASE = Symbol('DATABASE');
export const InjectDatabase = () => Inject(DATABASE);

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

async function connect(): Promise<Connection> {
  if (config.databaseUrl.startsWith('pglite:')) {
    const client = new PGlite(config.databaseUrl.slice('pglite:'.length));
    const db = drizzlePglite(client);
    await migratePglite(db, { migrationsFolder });
    return { db, close: () => client.close() };
  }
  const pool = new Pool({ connectionString: config.databaseUrl });
  pool.on('error', (error) => new Logger('Database').error(error));
  const db = drizzlePool(pool);
  await migratePool(db, { migrationsFolder });
  return { db, close: () => pool.end() };
}

@Global()
@Module({
  providers: [
    { provide: CONNECTION, useFactory: connect },
    { provide: DATABASE, inject: [CONNECTION], useFactory: ({ db }: Connection) => db },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(CONNECTION) private readonly connection: Connection) {}

  onApplicationShutdown(): Promise<void> {
    return this.connection.close();
  }
}

const hasCode = (code: string) => (error: unknown) =>
  error instanceof DrizzleQueryError && (error.cause as { code?: string } | undefined)?.code === code;

export const isUniqueViolation = hasCode('23505');
export const isForeignKeyViolation = hasCode('23503');
export const isInvalidText = hasCode('22021');
