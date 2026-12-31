import pg from 'pg';

const g = globalThis as { __pool?: pg.Pool };
export const pool = (g.__pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, params)).rows as T[];
}
export async function one<T = any>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}
export async function audit(actor: string, action: string, object?: string) {
  await pool.query('INSERT INTO audit_logs (actor, action, object) VALUES ($1,$2,$3)', [actor, action, object ?? null]);
}
export async function setting<T>(key: string, fallback: T): Promise<T> {
  const row = await one<{ value: T }>('SELECT value FROM settings WHERE key=$1', [key]);
  return row ? row.value : fallback;
}
export async function saveSetting(key: string, value: unknown) {
  await pool.query(
    'INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2',
    [key, JSON.stringify(value)],
  );
}
