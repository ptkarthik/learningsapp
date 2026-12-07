import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { schema, type Schema } from './schema.js';

export type Db = PgDatabase<PgQueryResultHKT, Schema>;

export interface DbHandle {
  db: Db;
  kind: 'pglite' | 'postgres';
  close: () => Promise<void>;
}

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../migrations', import.meta.url));

/**
 * Create a database handle from a URL.
 *  - `postgres://…` / `postgresql://…` → PostgreSQL server via node-postgres (staging/production, Docker dev).
 *  - `pglite:memory` → in-process PostgreSQL (WASM), in memory; used by automated tests.
 *  - `pglite:<directory>` → in-process PostgreSQL persisted to a directory; local dev without Docker.
 *    PGlite allows one process per directory, so only the API process may open it.
 */
export async function createDb(url: string): Promise<DbHandle> {
  if (url.startsWith('postgres://') || url.startsWith('postgresql://')) {
    const { Pool } = (await import('pg')).default;
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10) });
    const db = drizzle(pool, { schema, casing: 'snake_case' }) as unknown as Db;
    return { db, kind: 'postgres', close: () => pool.end() };
  }
  if (url.startsWith('pglite:')) {
    const target = url.slice('pglite:'.length);
    const { PGlite } = await import('@electric-sql/pglite');
    const { drizzle } = await import('drizzle-orm/pglite');
    // pg_trgm powers typo-tolerant search; a PostgreSQL server gets it from the migration's CREATE EXTENSION.
    const { pg_trgm } = await import('@electric-sql/pglite/contrib/pg_trgm');
    const extensions = { pg_trgm };
    let client;
    if (target === 'memory' || target === '') {
      client = new PGlite({ extensions });
    } else {
      mkdirSync(target, { recursive: true });
      client = new PGlite(target, { extensions });
    }
    await client.waitReady;
    const db = drizzle(client, { schema, casing: 'snake_case' }) as unknown as Db;
    return { db, kind: 'pglite', close: () => client.close() };
  }
  throw new Error(`Unsupported DATABASE_URL scheme: ${url.split(':')[0]}`);
}

/** Apply all pending migrations from packages/db/migrations. */
export async function runMigrations(handle: DbHandle): Promise<void> {
  if (handle.kind === 'postgres') {
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(handle.db as any, { migrationsFolder: MIGRATIONS_FOLDER });
  } else {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(handle.db as any, { migrationsFolder: MIGRATIONS_FOLDER });
  }
}
