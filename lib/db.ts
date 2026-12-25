import pg from "pg";

declare global {
  var __pool: pg.Pool | undefined;
}

export class NotConfigured extends Error {}

function pool() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new NotConfigured("DATABASE_URL");
  // Serverless: har bir nusxada kam ulanish, bo‘sh ulanish tez yopiladi.
  globalThis.__pool ??= new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5000 });
  return globalThis.__pool;
}

export async function q<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query(sql, params)).rows as T[];
}
export async function one<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}

/** true — ruxsat bor; false — chegaradan oshdi. */
export async function allow(key: string, limit: number, minutes: number) {
  const row = await one<{ n: number }>(
    `with old as (delete from rate_hits where at < now() - interval '1 day'),
          ins as (insert into rate_hits(key) values ($1))
     select count(*)::int n from rate_hits where key = $1 and at > now() - make_interval(mins => $2)`,
    [key, minutes],
  );
  return (row?.n ?? 0) < limit;
}

export type Query = <R = Record<string, any>>(sql: string, params?: unknown[]) => Promise<R[]>;
/** Hammasi birga bajariladi yoki hech biri bajarilmaydi. */
export async function tx<R>(fn: (q: Query) => Promise<R>): Promise<R> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const r = await fn(async (sql, params = []) => (await c.query(sql, params)).rows as any);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
export const hasDb = () => !!(process.env.DATABASE_URL || process.env.POSTGRES_URL);
