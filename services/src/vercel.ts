// The same four sites as one Vercel Function. The host name picks the site. scripts/build-vercel.mjs bundles this file.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { attachDatabasePool } from '@vercel/functions'
import { send } from './http.ts'
import { byHost, prepare } from './server.ts'

let ready: Promise<ReturnType<typeof byHost>> | null = null
const app = () => ready ??= prepare().then(apps => { for (const a of apps) attachDatabasePool(a.db.pool); return byHost(apps) }, e => { ready = null; throw e }) // A failed start is tried again on the next request.
export default async (req: IncomingMessage, res: ServerResponse) => {
  try { await (await app())(req, res) } catch (e) { console.error('start:', e instanceof Error ? e.message : e); send(res, 503, { error: 'SERVER' }) }
}
