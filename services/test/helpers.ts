import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Person } from '@thirdturn/domain/kit.ts'
import type { Room } from '@thirdturn/domain/room.ts'
import type { PatientCase } from '@thirdturn/domain/patient.ts'

/** Each test file gets its own ports, so files can run side by side. */
export async function boot(base: number, env: Record<string, string> = {}) {
  const log = join(tmpdir(), `thirdturn-${process.pid}-${base}.jsonl`)
  rmSync(log, { force: true })
  Object.assign(process.env, { CLINIC_ORIGIN: `http://127.0.0.1:${base}`, MOBILITY_ORIGIN: `http://localhost:${base + 1}`, IMAGING_ORIGIN: `http://[::1]:${base + 2}`, LANGUAGE_ORIGIN: `http://[::1]:${base + 3}`, ...env })
  const { connection } = await import('../src/db.ts'), { start } = await import('../src/server.ts'), { origins } = await import('../src/config.ts')
  const config = connection('thirdturn_test'), run = await start(config, log)
  const lines = () => { try { return readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l) as { site: string; path: string; method: string; status: number }) } catch { return [] } }
  return { run, origins, config, partnerRequests: () => lines().filter(l => l.site !== 'clinic'), end: async () => { await run.close(); rmSync(log, { force: true }) } }
}
export type Json = Record<string, any>
export class Client {
  cookie = ''; origin: string; auth?: string
  constructor(origin: string, auth?: string) { this.origin = origin; this.auth = auth }
  async go(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: Json }> {
    const r = await fetch(this.origin + path, { method, headers: { ...(body ? { 'content-type': 'application/json', origin: this.origin } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...(this.auth ? { authorization: `Bearer ${this.auth}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined })
    const set = r.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0]
    return { status: r.status, body: await r.json() as Json }
  }
}
export class Staff extends Client {
  generation = 1; room!: Room
  private take(r: { status: number; body: Json }) { if (r.body.room) { this.room = r.body.room as Room; this.generation = r.body.generation as number } return r }
  async open() { return this.take(await this.go('POST', '/api/room', {})) }
  async act(action: Json) { return this.take(await this.go('POST', '/api/act', { generation: this.generation, action })) }
  async read(partner: string, revision = 0) { return this.take(await this.go('POST', '/api/read', { generation: this.generation, partner, revision })) }
  async reset() { return this.take(await this.go('POST', '/api/reset', {})) }
  async invite(partner: string) { return (await this.go('POST', '/api/invite', { generation: this.generation, partner })).body }
  async links() { return (await this.go('POST', '/api/patient-links', { generation: this.generation })).body.links as Record<Person, string> }
  async consent() { await this.act({ type: 'review' }); return this.act({ type: 'allow' }) }
}
export async function desk(staff: Staff, origin: string, partner: string) {
  const invite = await staff.invite(partner), d = new Client(origin)
  const r = await d.go('POST', '/api/redeem', { token: String(invite.url).split('#')[1] })
  return { d, invite, first: r, reply: (expectedRevision: number, rest: Json) => d.go('POST', '/api/desk/reply', { expectedRevision, ...rest }) }
}
export async function answer(origin: string, link: string, decision: 'accept' | 'decline') {
  const p = new Client(origin, link), c = (await p.go('GET', '/api/patient')).body.case as PatientCase
  return p.go('POST', '/api/patient/decision', { version: 1, proposalId: 'CURRENT', revision: c.rev, decision })
}
/** A room with a verified 08:50 offer, ready for answers. */
export async function offered(origins: Record<string, string>) {
  const staff = new Staff(origins.clinic); await staff.open(); await staff.consent()
  const mobility = await desk(staff, origins.mobility, 'mobility'); await mobility.reply(0, { arrive: '08:50' }); await staff.read('mobility', 1)
  return { staff, mobility, links: await staff.links() }
}
