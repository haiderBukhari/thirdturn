// One partner site. Mobility, imaging and language run this same module, each with its own origin, tables and database role.
// It owns its facts. The clinic can ask and read. Only a desk session on this site can change them.
import { days } from '@thirdturn/domain/kit.ts'
import { BACKUP_FEE_CENTS, hhmm, toMin, type RideQuote } from '@thirdturn/domain/fixture.ts'
import { inviteLifetime, offerLifetime, origins, phoneOrigin, roomLifetime, type PartnerSite } from './config.ts'
import { contracts, type Coverage, type Scan } from './contracts.ts'
import type { Db } from './db.ts'
import { HttpError, blocked, call, code, cookie, hash, limit, setCookie, signed, token, type Ctx, type Routes } from './http.ts'

interface Request { scenario: string; body: Record<string, unknown>; since_revision: number; closed: boolean; expires_at: Date }
interface Fact { revision: number; body: Record<string, unknown>; created_at: Date }
interface Reservation { id: string; operation: string; revision: number; items: string[]; status: 'reserved' | 'released' | 'cancelled' }
const sessionLife = 30 * 60_000
const common = (scenario: string, serviceDate: string, revision: number, at: number) => ({ version: 1 as const, scenario, serviceDate, zone: 'America/Toronto', revision, expiresAt: new Date(at + offerLifetime).toISOString() })

/** What this site publishes for one public reference. No names, no session, no other reference. */
export async function published(site: PartnerSite, db: Db, scenario: string) {
  const [r] = await db.q<Request>('SELECT * FROM requests WHERE scenario = $1 AND expires_at > now() AND NOT closed', [scenario])
  const [f] = r ? await db.q<Fact>('SELECT revision, body, created_at FROM facts WHERE scenario = $1 ORDER BY revision DESC LIMIT 1', [scenario]) : []
  const revision = f?.revision ?? 0
  const [kept] = r ? await db.q<Reservation>('SELECT * FROM reservations WHERE scenario = $1 ORDER BY created_at DESC LIMIT 1', [scenario]) : []
  const reservation = kept ? { reservation: { id: kept.id, status: kept.status, revision: kept.revision, items: kept.items } } : {}
  if (site === 'mobility') {
    const usual = { arrive: '09:00', pickup: '12:30', note: 'Usual accessible shuttle, Zone A to Stop C' }
    if (!r) return { reference: scenario, request: 'none', usual }
    if (!f || revision <= r.since_revision) return { reference: scenario, request: 'open', answered: false, usual }
    if (f.body.unavailable) return { reference: scenario, request: 'open', answered: true, available: false, revision, usual, ...reservation }
    const quote: RideQuote = { ...common(scenario, days[0], revision, f.created_at.getTime()), offerId: 'Q7', arrive: String(f.body.arrive), pickup: '12:30', accessible: true, fareCADCents: 0 }
    return { reference: scenario, request: 'open', answered: true, available: true, revision, expired: kept?.status !== 'reserved' && Date.parse(quote.expiresAt) <= Date.now(), quote, note: kept?.status === 'reserved' ? 'Reserved for this reference until the dispatcher cancels it.' : 'An offer is not a booking.', ...reservation }
  }
  // Imaging and language publish a standing schedule. A desk change adds a revision on top of it.
  const rev = revision + 1, now = Date.now(), on = (key: string) => f?.body[key] !== false
  if (site === 'imaging') { // The second scanner is mentioned only to a clinic that asked about it.
    const backup = r?.body.wants === 'backup', windows: Scan[] = ['S7', ...(backup ? ['S8'] : [])].map(windowId => ({ ...common(scenario, days[0], rev, now), windowId, available: on(windowId), classCode: 'SCAN_A', start: '09:00', durationMin: 20 }))
    return { reference: scenario, request: r ? 'open' : 'none', revision: rev, windows, ...(backup ? { feesCADCents: { S8: BACKUP_FEE_CENTS } } : {}), ...reservation }
  }
  return { reference: scenario, request: r ? 'open' : 'none', revision: rev,
    coverage: ([['I14', days[1]], ['I21', days[2]]] as const).map(([id, date]): Coverage => ({ ...common(scenario, date, rev, now), coverageId: id, language: 'UR', available: on(id), start: '08:45', end: '12:15' })), ...reservation }
}

export function providerRoutes(site: PartnerSite, db: Db): Routes {
  const cookieName = `tt_${site}_desk`
  const desk = async (c: Ctx) => {
    const t = cookie(c.req, cookieName)
    const [s] = t ? await db.q<{ scenario: string }>('SELECT s.scenario FROM sessions s JOIN requests r USING (scenario) WHERE s.token_hash = $1 AND s.expires_at > now() AND r.expires_at > now() AND NOT r.closed', [hash(t)]) : []
    if (!s) throw new HttpError(401, 'FORBIDDEN')
    return s.scenario
  }
  const deskView = async (scenario: string) => {
    const [r] = await db.q<Request>('SELECT * FROM requests WHERE scenario = $1', [scenario])
    return { site, now: Date.now(), asked: r.body, ...await published(site, db, scenario), latest: (await db.q<{ revision: number }>('SELECT coalesce(max(revision), 0)::int AS revision FROM facts WHERE scenario = $1', [scenario]))[0].revision }
  }
  const scenarioOf = (v: unknown) => { if (typeof v !== 'string' || !/^[A-Z0-9_-]{2,32}$/.test(v)) throw new HttpError(400, 'BAD_INPUT'); return v }
  return [
    // From the clinic service, signed.
    ['POST', /^\/api\/requests$/, async c => {
      signed(site, c)
      const scenario = scenarioOf(c.body.scenario)
      if (site === 'mobility' && !contracts.rideRequest(c.body)) throw new HttpError(422, 'BAD_INPUT')
      await db.q('DELETE FROM requests WHERE expires_at < now()')
      await db.q(`INSERT INTO requests (scenario, body, expires_at) VALUES ($1, $2, $3) ON CONFLICT (scenario) DO UPDATE SET closed = false, body = excluded.body,
        since_revision = (SELECT coalesce(max(revision), 0) FROM facts WHERE scenario = $1)`, [scenario, c.body, new Date(Date.now() + roomLifetime)])
      return { ok: true }
    }],
    ['POST', /^\/api\/requests\/close$/, async c => { signed(site, c); const s = scenarioOf(c.body.scenario); await db.q("UPDATE reservations SET status = 'released' WHERE scenario = $1 AND status = 'reserved'", [s]); await db.q('UPDATE requests SET closed = true WHERE scenario = $1', [s]); return { ok: true } }],
    // Reserves exactly what the clinic read, or nothing. The same operation always gets the same reservation back, so a lost reply is safe to ask for again.
    ['POST', /^\/api\/reservations$/, async c => {
      signed(site, c)
      const scenario = scenarioOf(c.body.scenario), operation = String(c.body.operation), revision = Number(c.body.revision), items = Array.isArray(c.body.items) ? c.body.items.map(String) : []
      if (!/^[A-Z0-9-]{4,40}$/.test(operation) || !items.length || !items.every(i => ({ mobility: ['Q7'], imaging: ['S7', 'S8'], language: ['I14', 'I21'] })[site].includes(i))) throw new HttpError(400, 'BAD_INPUT')
      return db.tx(async s => {
        const { rows: [r] } = await s.query<Request>('SELECT * FROM requests WHERE scenario = $1 AND NOT closed AND expires_at > now() FOR UPDATE', [scenario])
        if (!r) return { ok: false, reason: 'CLOSED' }
        const { rows: [same] } = await s.query<Reservation>('SELECT * FROM reservations WHERE scenario = $1 AND operation = $2', [scenario, operation])
        if (same?.status === 'reserved') return { ok: true, id: same.id, revision: same.revision }
        const { rows: [f] } = await s.query<Fact>('SELECT revision, body, created_at FROM facts WHERE scenario = $1 ORDER BY revision DESC LIMIT 1', [scenario])
        const now = (f?.revision ?? 0) + (site === 'mobility' ? 0 : 1)
        const free = site === 'mobility' ? !!f && !f.body.unavailable && f.created_at.getTime() + offerLifetime > Date.now() : items.every(i => f?.body[i] !== false)
        if (same?.status === 'cancelled' || now !== revision || !free) return { ok: false, reason: 'CHANGED' }
        await s.query("UPDATE reservations SET status = 'released' WHERE scenario = $1 AND status = 'reserved'", [scenario]) // One request holds one reservation.
        const id = `${{ mobility: 'RIDE', imaging: 'SCAN', language: 'LANG' }[site]}-${code(6)}`
        await s.query("INSERT INTO reservations (id, scenario, operation, revision, items, status) VALUES ($1, $2, $3, $4, $5, 'reserved') ON CONFLICT (scenario, operation) DO UPDATE SET id = excluded.id, revision = excluded.revision, items = excluded.items, status = 'reserved', created_at = now()", [id, scenario, operation, revision, items])
        return { ok: true, id, revision }
      })
    }],
    ['POST', /^\/api\/reservations\/release$/, async c => {
      signed(site, c)
      await db.q("UPDATE reservations SET status = 'released' WHERE scenario = $1 AND operation = $2 AND status = 'reserved'", [scenarioOf(c.body.scenario), String(c.body.operation)]); return { ok: true }
    }],
    ['POST', /^\/api\/invites$/, async c => {
      signed(site, c)
      const scenario = scenarioOf(c.body.scenario), t = token(), short = code(8), expires = new Date(Date.now() + inviteLifetime)
      const [r] = await db.q('SELECT 1 FROM requests WHERE scenario = $1 AND NOT closed AND expires_at > now()', [scenario])
      if (!r) throw new HttpError(409, 'NO_REQUEST')
      await db.q('DELETE FROM invites WHERE scenario = $1 AND used_at IS NULL', [scenario]) // Only the newest invitation works.
      await db.q('INSERT INTO invites (token_hash, code_hash, scenario, expires_at) VALUES ($1, $2, $3, $4)', [hash(t), hash(short), scenario, expires])
      // The one-time value sits after "#", which browsers never send to a server or write to its logs.
      return { url: `${origins[site]}/join#${t}`, phoneUrl: site === 'mobility' && phoneOrigin ? `${phoneOrigin}/join#${t}` : null, joinAt: `${site === 'mobility' && phoneOrigin ? phoneOrigin : origins[site]}/join`, code: short, expiresAt: expires.toISOString() }
    }],
    // Public. Read by this site's own bridge frame, and by the clinic service when it checks a reference at its source.
    ['GET', /^\/api\/facts\/([A-Z0-9_-]{2,32})$/, async (c, scenario) => { limit(`facts:${site}:${c.ip}`, 240); return { site, now: Date.now(), ...await published(site, db, scenario) } }],
    // The desk.
    ['POST', /^\/api\/redeem$/, async c => {
      const guesses = `redeem:${site}:${c.ip}`; blocked(guesses, 10)
      const given = typeof c.body.token === 'string' ? ['token_hash', c.body.token] : ['code_hash', String(c.body.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')]
      const t = token()
      const scenario = await db.tx(async s => {
        const { rows: [i] } = await s.query<{ scenario: string }>(`UPDATE invites SET used_at = now() WHERE ${given[0]} = $1 AND used_at IS NULL AND expires_at > now() RETURNING scenario`, [hash(given[1])])
        if (!i) { limit(guesses, 10); throw new HttpError(410, 'INVITE_GONE') }
        await s.query('INSERT INTO sessions (token_hash, scenario, expires_at) VALUES ($1, $2, $3)', [hash(t), i.scenario, new Date(Date.now() + sessionLife)])
        return i.scenario
      })
      setCookie(c.res, cookieName, t, sessionLife / 1000)
      return deskView(scenario)
    }],
    ['GET', /^\/api\/desk$/, async c => deskView(await desk(c))],
    ['POST', /^\/api\/desk\/leave$/, async c => { const t = cookie(c.req, cookieName); if (t) await db.q('DELETE FROM sessions WHERE token_hash = $1', [hash(t)]); setCookie(c.res, cookieName, '', 0); return { ok: true } }],
    ['POST', /^\/api\/desk\/reply$/, async c => {
      const scenario = await desk(c), { expectedRevision, unavailable, arrive, key, available } = c.body
      let body: Record<string, unknown>
      if (site === 'mobility') {
        if (unavailable === true) body = { unavailable: true }
        else { const m = typeof arrive === 'string' && /^\d\d:\d\d$/.test(arrive) ? toMin(arrive) : 0; if (m < 510 || m > 540) throw new HttpError(422, 'BAD_INPUT'); body = { arrive: hhmm(m) } }
      } else {
        if (!(site === 'imaging' ? ['S7', 'S8'] : ['I14', 'I21']).includes(String(key)) || typeof available !== 'boolean') throw new HttpError(422, 'BAD_INPUT')
        body = { [String(key)]: available }
      }
      const revision = await db.tx(async s => {
        const { rows: [r] } = await s.query<Request>('SELECT * FROM requests WHERE scenario = $1 FOR UPDATE', [scenario])
        const { rows: [last] } = await s.query<Fact>('SELECT revision, body FROM facts WHERE scenario = $1 ORDER BY revision DESC LIMIT 1', [scenario])
        if (r.closed) throw new HttpError(410, 'NO_REQUEST')
        if (expectedRevision !== (last?.revision ?? 0)) throw new HttpError(409, 'CONFLICT') // Someone else already changed it.
        const next = (last?.revision ?? 0) + 1
        await s.query('INSERT INTO facts (scenario, revision, body) VALUES ($1, $2, $3)', [scenario, next, site === 'mobility' ? body : { ...last?.body, ...body }])
        // Taking back something that was reserved cancels the reservation in the same moment. The clinic reads that with the new reply.
        const taken = site === 'mobility' ? ['Q7'] : available === false ? [String(key)] : []
        if (taken.length) await s.query("UPDATE reservations SET status = 'cancelled' WHERE scenario = $1 AND status = 'reserved' AND items && $2", [scenario, taken])
        return next
      })
      // Only a hint that something changed. If it is lost, "Check for a reply" on the clinic page reads the same record.
      // A notice names the published revision. Imaging and language count their standing schedule as the first one.
      const notified = await call('clinic', origins.clinic, '/api/notices', { partner: site, scenario, revision: site === 'mobility' ? revision : revision + 1 }).then(() => true, () => false)
      return { ...await deskView(scenario), notified }
    }]
  ]
}
