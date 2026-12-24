// Runs the four sites. Each has its own origin, routes, files and database role. They talk only over HTTP.
import { appendFileSync, existsSync } from 'node:fs'
import { readFile, realpath } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PoolConfig } from 'pg'
import { aiRoutes } from './ai.ts'
import { clinicRoutes } from './clinic.ts'
import { networkOf, origins, phoneOrigin, secure, sites, type Site } from './config.ts'
import { connection, migrate, open, type Db } from './db.ts'
import { HttpError, parse, readBody, send, type Routes } from './http.ts'
import { providerRoutes } from './provider.ts'

const dist = fileURLToPath(new URL('../../dist/', import.meta.url))
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' }
/** The files another agent site has to read. Nothing under /api ever gets a cross-origin header. */
const publicFiles = (site: Site) => new Set(['/agent-manifest.json', '/links.json', '/agent-mcp.json', `/${networkOf[site]}.network.json`, '/.well-known/nsdeploy.json', '/.well-known/nsdeploy-agent.json'])

async function file(site: Site, path: string, req: IncomingMessage, res: ServerResponse) {
  const root = join(dist, site)
  const name = path === '/' || path === '/join' || path === '/patient' || path === '/app' || path === '/open-slots' || path === '/desk' ? '/index.html' : path
  let real: string, body: Buffer
  try {
    real = await realpath(join(root, name))
    if (!real.startsWith(await realpath(root) + sep)) throw new Error()
    body = await readFile(real)
  } catch { throw new HttpError(404, 'NOT_FOUND') }
  const headers: Record<string, string> = { 'content-type': types[extname(real)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    'cache-control': name.startsWith('/assets/') ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'no-cache',
    'vercel-cdn-cache-control': 'max-age=31536000' } // Vercel keeps copies near visitors and drops them on every deployment. Browsers never see this line.
  if (publicFiles(site).has(name)) headers['access-control-allow-origin'] = '*'
  if (name === '/runtime/sandbox-worker.js') headers['content-security-policy'] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'"
  // Pages people act on cannot be framed. The bridge page must stay framable: that is how a linked site reads a fact.
  if (name === '/index.html') headers['content-security-policy'] = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
  if (secure) headers['strict-transport-security'] = 'max-age=31536000'
  res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body)
}

type Answer = (req: IncomingMessage, res: ServerResponse) => Promise<void> | void
interface App { site: Site; hosts: string[]; db: Db; answer: Answer; stop?: () => void }
/** The four sites, ready to answer but not listening yet. */
export async function prepare(config: PoolConfig = connection(), log = process.env.REQUEST_LOG): Promise<App[]> {
  await migrate(config)
  return sites.map(site => {
    const db = open(site, config), clinic = site === 'clinic' ? clinicRoutes(db) : null
    const routes: Routes = [...aiRoutes(site, db), ...clinic?.routes ?? providerRoutes(site as Exclude<Site, 'clinic'>, db)]
    const own = [origins[site], ...(site === 'mobility' && phoneOrigin ? [phoneOrigin] : [])], hosts = own.map(o => new URL(o).host)
    const answer = async (req: IncomingMessage, res: ServerResponse) => {
      let path = '/'
      try {
        // An unknown host name means a rebinding attempt or a wrong address. Neither gets an answer.
        if (!hosts.includes(String(req.headers.host))) throw new HttpError(421, 'WRONG_HOST')
        const url = new URL(req.url ?? '/', origins[site]); path = decodeURIComponent(url.pathname)
        if (!path.startsWith('/api/')) {
          if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'BAD_INPUT')
          return await file(site, path, req, res)
        }
        if (path === '/api/health') return send(res, 200, { site, ok: (await db.q('SELECT 1')).length === 1 })
        const hit = routes.find(([m, p]) => m === req.method && p.test(path))
        if (!hit) throw new HttpError(404, 'NOT_FOUND')
        // A page on another site cannot post here, even with this visitor's cookie.
        const from = req.headers.origin
        if (from && req.method !== 'GET' && !own.includes(from)) throw new HttpError(403, 'FORBIDDEN')
        const bytes = req.method === 'GET' ? Buffer.alloc(0) : await readBody(req, hit[3]), audio = String(req.headers['content-type']).startsWith('audio/'), raw = audio ? '' : bytes.toString('utf8')
        const ip = secure ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() || 'proxy' : req.socket.remoteAddress ?? ''
        const out = await hit[2]({ req, res, url, raw, bytes, ip, body: parse(raw) }, ...hit[1].exec(path)!.slice(1))
        if (out !== undefined) send(res, 200, out)
      } catch (e) {
        if (e instanceof HttpError) return send(res, e.status, { error: e.message, ...(e.hops?.length ? { calls: e.hops } : {}) })
        console.error(site, req.method, path, e instanceof Error ? e.message : e)
        send(res, 500, { error: 'SERVER' })
      } finally {
        // Path, status and origin only. Never a body, cookie, token or query.
        if (log) appendFileSync(log, JSON.stringify({ at: Date.now(), site, method: req.method, path, status: res.statusCode, origin: req.headers.origin ?? null }) + '\n')
      }
    }
    return { site, hosts, db, answer, stop: clinic?.close }
  })
}
/** One address for all four domains. The host name picks the site. */
export function byHost(apps: App[]): Answer {
  const at = new Map(apps.flatMap(a => a.hosts.map(h => [h, a.answer] as const)))
  return (req, res) => {
    const answer = at.get(String(req.headers.host))
    if (answer) return answer(req, res)
    // Hosts probe a container by address, not by name. They learn only that it is up.
    if (req.url === '/api/health') return send(res, 200, { ok: true })
    send(res, 421, { error: 'WRONG_HOST' })
  }
}

export interface Running { close: () => Promise<void>; stop: (site: Site) => Promise<void> }
export async function start(config: PoolConfig = connection(), log = process.env.REQUEST_LOG): Promise<Running> {
  const apps = await prepare(config, log), servers = new Map<Site, Server>()
  const listen = (server: Server, port: number, host: string) => new Promise<void>((ok, no) => { server.once('error', no); server.listen(port, host, ok) })
  // Hosts hand out one port for everything. A PORT that is just the clinic's own local address is not that.
  if (process.env.PORT && process.env.PORT !== new URL(origins.clinic).port) {
    const server = createServer(byHost(apps)); for (const a of apps) servers.set(a.site, server)
    await listen(server, Number(process.env.PORT), '0.0.0.0')
  } else for (const { site, answer } of apps) {
    const server = createServer(answer), at = new URL(process.env[`${site.toUpperCase()}_LISTEN`] ?? origins[site])
    servers.set(site, server)
    await listen(server, Number(at.port), site === 'mobility' && phoneOrigin && !secure ? '0.0.0.0' : at.hostname.replace(/^\[|\]$/g, ''))
  }
  const down = async (a: App) => { a.stop?.(); const s = servers.get(a.site)!; if (s.listening) { s.closeAllConnections(); await new Promise(ok => s.close(ok)) } }
  return { close: async () => { for (const a of apps) { await down(a); await a.db.end() } }, stop: site => down(apps.find(a => a.site === site)!) }
}

if (import.meta.main) {
  if (!existsSync(dist)) { console.error('Run "npm run build" first.'); process.exit(1) }
  const run = await start()
  for (const s of sites) console.log(`${s.padEnd(9)} ${origins[s]}/`)
  if (phoneOrigin) console.log(`phone     ${phoneOrigin}/join`)
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => run.close().then(() => process.exit(0)))
}
