import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { env } from './env';

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
};

const requiresSsl =
  !env.DATABASE_URL.includes('localhost') && !env.DATABASE_URL.includes('127.0.0.1');

export const pool: Pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    ssl: requiresSsl ? { rejectUnauthorized: true } : false,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    max: 10,
  });

if (env.NODE_ENV !== 'production') {
  globalForDb.pgPool = pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}