import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import type { Site } from './config.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
/** Each connection takes its site's database role and keeps it. A transaction pooler would lose that, so Neon's pooled address is swapped for its direct one. */
const url = () => (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL)?.replace(/-pooler(\.[^/]*neon\.tech)/, '$1')
export const connection = (database = 'thirdturn'): pg.PoolConfig => url()
  ? { connectionString: url() } : { host: root + '.data', port: 5544, user: 'thirdturn', database }
export type Sql = pg.PoolClient
export interface Db { q: <T extends pg.QueryResultRow>(text: string, values?: unknown[]) => Promise<T[]>; tx: <T>(f: (c: Sql) => Promise<T>) => Promise<T>; pool: pg.Pool; end: () => Promise<void> }

export async function migrate(config: pg.PoolConfig) {
  const c = new pg.Client(config); await c.connect()
  const schema = readFileSync(root + 'db/schema.sql', 'utf8'), version = createHash('sha256').update(schema).digest('hex')
  const done = async () => (await c.query("SELECT to_regclass('public.tt_schema') IS NOT NULL AS made")).rows[0].made && (await c.query('SELECT 1 FROM public.tt_schema WHERE version = $1', [version])).rowCount === 1
  try {
    if (await done()) return // The usual case. A serverless host starts often, and this keeps a start short.
    await c.query('SELECT pg_advisory_lock(7107)')
    if (await done()) return
    await c.query(schema)
    await c.query('CREATE TABLE IF NOT EXISTS public.tt_schema (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
    await c.query('INSERT INTO public.tt_schema (version) VALUES ($1) ON CONFLICT DO NOTHING', [version])
  } finally { await c.end() }
}
/** Every connection drops to its own site's role, so one site's code cannot read another site's tables. */
export function open(site: Site, config: pg.PoolConfig): Db {
  const pool = new pg.Pool({ ...config, max: process.env.VERCEL ? 3 : 8, idleTimeoutMillis: process.env.VERCEL ? 5000 : 10_000, onConnect: async (c: pg.ClientBase) => { await c.query(`SET ROLE tt_${site}`); await c.query(`SET search_path TO ${site}`) } } as pg.PoolConfig)
  pool.on('error', e => console.error(`${site} database:`, e.message))
  return {
    q: async <T extends pg.QueryResultRow>(text: string, values: unknown[] = []) => (await pool.query<T>(text, values)).rows,
    tx: async f => {
      const c = await pool.connect()
      try { await c.query('BEGIN'); const out = await f(c); await c.query('COMMIT'); return out }
      catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
    },
    pool, end: () => pool.end()
  }
}
