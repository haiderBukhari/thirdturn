import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { secret, secure, type Site } from './config.ts'

export class HttpError extends Error { status: number; /** What was tried before it failed. */ hops?: Hop[]; constructor(status: number, code: string) { super(code); this.status = status } }
export interface Ctx { req: IncomingMessage; res: ServerResponse; url: URL; body: Record<string, unknown>; raw: string; bytes: Buffer<ArrayBuffer>; ip: string }
export type Handler = (c: Ctx, ...params: string[]) => Promise<unknown>
export type Routes = [method: string, path: RegExp, handler: Handler, bytes?: number][]

export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const token = () => randomBytes(24).toString('base64url')
const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // No 0, O, 1, I or L.
export const code = (n: number) => Array.from(randomBytes(n * 2)).filter(b => b < 248).slice(0, n).map(b => alphabet[b % 31]).join('').padEnd(n, 'X')

export function send(res: ServerResponse, status: number, value: unknown) {
  if (res.headersSent || res.destroyed) return
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(JSON.stringify(value))
}
/** Too much is refused, but the rest is still taken in and thrown away. Otherwise this connection breaks on the caller's next request. */
export const readBody = (req: IncomingMessage, limit = 16_384) => new Promise<Buffer<ArrayBuffer>>((ok, no) => {
  const parts: Buffer[] = []; let n = 0
  req.on('data', (part: Buffer) => {
    n += part.length
    if (n <= limit) parts.push(part)
    else { parts.length = 0; no(new HttpError(413, 'BAD_INPUT')); if (n > 8_000_000) req.destroy() }
  }).on('end', () => ok(Buffer.concat(parts))).on('error', no)
})
export const parse = (raw: string): Record<string, unknown> => {
  try { const v = raw ? JSON.parse(raw) : {}; if (v && typeof v === 'object' && !Array.isArray(v)) return v } catch { /* Fall through. */ }
  throw new HttpError(400, 'BAD_INPUT')
}
export const cookie = (req: IncomingMessage, name: string) => req.headers.cookie?.split(/; */).find(p => p.startsWith(name + '='))?.slice(name.length + 1)
export const setCookie = (res: ServerResponse, name: string, value: string, seconds: number) =>
  res.setHeader('set-cookie', `${name}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`)

/** Fixed one-minute window per caller. It lives in this process, so it only slows bursts. What costs money is counted in the database. */
const hits = new Map<string, { n: number; until: number }>()
export function limit(key: string, max: number, now = Date.now()) {
  const h = hits.get(key)
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k)
  if (!h || h.until < now) { hits.set(key, { n: 1, until: now + 60_000 }); return }
  if (++h.n > max) throw new HttpError(429, 'TOO_MANY')
}

/** For guesses: only failures count, and once there are too many, even a right answer waits. */
export const blocked = (key: string, max: number, now = Date.now()) => { const h = hits.get(key); if (h && h.until >= now && h.n >= max) throw new HttpError(429, 'TOO_MANY') }

/** Requests one server made to another while answering a page, so staff can see exactly what was asked and what came back. */
export interface Hop { to: Site; origin: string; method: string; path: string; ms: number; ok: boolean; at: number; signed: boolean; sent?: unknown; got?: unknown }
export const hops = new AsyncLocalStorage<Hop[]>()
export async function timed<T>(h: Omit<Hop, 'ms' | 'ok' | 'at' | 'got'>, got: (v: T) => unknown, f: () => Promise<T>): Promise<T> {
  const at = Date.now(), t = performance.now(), add = (ok: boolean, v?: unknown) => hops.getStore()?.push({ ...h, at, ms: performance.now() - t, ok, got: v })
  try { const v = await f(); add(true, got(v)); return v } catch (e) { add(false); throw e }
}

const mac = (to: Site, time: string, path: string, raw: string) => createHmac('sha256', secret).update([to, time, path, raw].join('\n')).digest()
/** A signed call between two of our own services. Never carries a model key or anything about a person. */
export const call = (to: Site, origin: string, path: string, body: unknown) => timed({ to, origin, method: 'POST', path, signed: true, sent: body }, v => path === '/api/invites' ? undefined : v, () => post(to, origin, path, body)) // A one-time code is never copied.
async function post(to: Site, origin: string, path: string, body: unknown): Promise<Record<string, unknown>> {
  const raw = JSON.stringify(body), time = String(Date.now())
  let r: Response
  try {
    r = await fetch(origin + path, { method: 'POST', body: raw, redirect: 'error', signal: AbortSignal.timeout(5000), headers: { 'content-type': 'application/json', 'x-tt-time': time, 'x-tt-sign': mac(to, time, path, raw).toString('hex') } })
  } catch { throw new HttpError(502, 'UNREACHABLE') }
  if (!r.ok) throw new HttpError(502, 'UNREACHABLE')
  return await r.json() as Record<string, unknown>
}
export function signed(site: Site, c: Ctx) {
  const time = String(c.req.headers['x-tt-time'] ?? ''), given = Buffer.from(String(c.req.headers['x-tt-sign'] ?? ''), 'hex')
  const want = mac(site, time, c.url.pathname, c.raw)
  if (given.length !== want.length || !timingSafeEqual(given, want) || !(Math.abs(Date.now() - Number(time)) < 60_000)) throw new HttpError(403, 'FORBIDDEN')
}
