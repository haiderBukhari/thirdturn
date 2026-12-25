// The clinic site: the only authority over bookings. Every change runs the same pure reducer as the offline demo,
// inside one transaction that holds the room's row lock.
import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import { days, names, type Person } from '@thirdturn/domain/kit.ts'
import { BACKUP_FEE_CENTS, CUTOFF, rideRequest, toMin, type Facts, type RideQuote } from '@thirdturn/domain/fixture.ts'
import { act, currentPlan, errorText, needed, newRoom, votable, type Action, type Partner, type Room } from '@thirdturn/domain/room.ts'
import type { Topic } from '@thirdturn/domain/schedule.ts'
import { patientCase } from '@thirdturn/domain/patient.ts'
import { networkOf, origins, phoneOrigin, roomLifetime, toolOf, type PartnerSite } from './config.ts'
import { contracts, type Coverage, type Scan } from './contracts.ts'
import type { Db, Sql } from './db.ts'
import { HttpError, call, code, cookie, hash, limit, setCookie, signed, token, type Ctx, type Hop, type Routes, hops, timed } from './http.ts'

interface Row { id: string; generation: number; scenario: string; rev: number; state: Omit<Room, 'log'>; expires_at: Date; notice?: Partial<Record<Partner, number>> }
/** An open page. `at` is the last thing it was told. */
interface Listener { res: ServerResponse; at?: { generation: number; rev: number; n: number; notice: Partial<Record<Partner, number>> } }
const staffCookie = 'tt_clinic_staff'
const partners: PartnerSite[] = ['mobility', 'imaging', 'language']
const status: Record<string, number> = { CONFLICT: 409, KEY_REUSED: 409, ROOM_DONE: 409, OLD_ROOM: 409, EXPIRED: 410, FORBIDDEN: 403, STAFF_REQUIRED: 403, PROVIDER_OWNED: 403, UNREACHABLE: 502, UNVERIFIED: 502, TOO_MANY: 429, BAD_INPUT: 400, NO_RECEIPT: 404, NOT_RESERVED: 502 }
const fail = (c: string): never => { throw new HttpError(status[c] ?? 422, c) }

// ---- Partner facts. A browser only ever hands over a reference. The clinic reads the pinned source itself.
const source = (partner: PartnerSite, scenario: string) => timed({ to: partner, origin: origins[partner], method: 'GET', path: `/api/facts/${scenario}`, signed: false }, v => v, () => fetchFacts(partner, scenario))
async function fetchFacts(partner: PartnerSite, scenario: string): Promise<Record<string, unknown>> {
  try {
    const r = await fetch(`${origins[partner]}/api/facts/${scenario}`, { redirect: 'error', signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw new Error()
    return await r.json() as Record<string, unknown>
  } catch { return fail('UNREACHABLE') }
}
const about = (f: { scenario: string; serviceDate: string; expiresAt: string }, scenario: string, date: string) =>
  f.scenario === scenario && f.serviceDate === date && Date.parse(f.expiresAt) > Date.now()
/** Checks shape, then meaning, and returns the action it justifies. Null means the partner has not answered. */
export function verified(partner: PartnerSite, scenario: string, f: Record<string, unknown>, claimed: number, room?: Pick<Room, 'backup' | 'bookings'>): Action | null {
  const revision = Number(f.revision ?? 0), kept = f.reservation as { id: string; status: string } | undefined
  const held = kept?.status === 'reserved' && room?.bookings?.some(b => b.partner === partner && b.id === kept.id)
  if (partner === 'mobility') {
    if (f.request !== 'open') return fail('UNVERIFIED')
    if (!f.answered) return null
    if (!(revision >= claimed)) return fail('UNVERIFIED')
    if (f.available === false) return { type: 'quote', revision, quote: null }
    const q = f.quote as RideQuote
    if (!contracts.rideQuote(q) || q.revision !== revision || q.scenario !== scenario || q.serviceDate !== rideRequest.serviceDate) return fail('UNVERIFIED')
    if (!held && Date.parse(q.expiresAt) <= Date.now()) return fail('EXPIRED')
    // Cost, access and return time are hard limits of the request. A late arrival is shown, because it is a real answer.
    if (!q.accessible || q.fareCADCents > rideRequest.maxFareCADCents || q.pickup < rideRequest.returnFrom) return fail('NOT_USABLE')
    return { type: 'quote', revision, quote: q, held }
  }
  if (!(revision >= claimed) || revision < 1) return fail('UNVERIFIED')
  if (partner === 'imaging') {
    const free = (id: string) => {
      const w = (f.windows as Scan[] | undefined)?.find(x => x.windowId === id)
      if (!w && id === 'S8') return false // Only published once the clinic has asked about it.
      if (!w || !contracts.imaging(w) || w.revision !== revision || !about(w, scenario, days[0])) return fail('UNVERIFIED')
      return w.available && w.classCode === 'SCAN_A' && w.start === '09:00' && toMin(w.start) + w.durationMin + 30 <= 650
    }
    const own = free('S7'), spare = free('S8') && (f.feesCADCents as Record<string, number> | undefined)?.S8 === BACKUP_FEE_CENTS
    return { type: 'partnerFacts', partner, revision, held, own, spare, patch: { scanner7: own || (room?.backup?.state === 'used' && spare) } }
  }
  const on = ([['I14', days[1]], ['I21', days[2]]] as const).map(([id, date]) => {
    const c = (f.coverage as Coverage[] | undefined)?.find(x => x.coverageId === id)
    if (!c || !contracts.coverage(c) || c.revision !== revision || !about(c, scenario, date)) return fail('UNVERIFIED')
    return c.available && c.language === 'UR' && toMin(c.start) <= CUTOFF && toMin(c.end) >= 735
  })
  return { type: 'partnerFacts', partner, revision, held, patch: { interpreter14: on[0], interpreter21: on[1] } }
}

/** Turns a request body into an action staff may take on a live room, or refuses it. */
export function staffAction(b: Record<string, unknown>): Action {
  const str = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : fail('BAD_INPUT') as never
  const whom = (v: unknown) => names.includes(v as Person) ? v as Person : fail('BAD_INPUT') as never
  switch (b.type) {
    case 'find': case 'review': case 'deny': case 'allow': case 'lookup': return { type: b.type }
    case 'settle': return { type: 'settle', who: whom(b.who), to: Number.isInteger(b.to) ? Number(b.to) : fail('BAD_INPUT') as never }
    case 'askBackup': return { type: 'askBackup', allow: b.allow === true }
    case 'useBackup': return { type: 'useBackup' }
    case 'rebook': case 'handled': return partners.includes(b.partner as Partner) ? { type: b.type, partner: b.partner as Partner } : fail('BAD_INPUT')
    case 'loseReply': return { type: 'loseReply', on: b.on === true }
    case 'refusal': return { type: 'refusal', who: whom(b.who), on: b.on === true }
    case 'whatIf': {
      if (b.arrive !== null && !(Number.isInteger(b.arrive) && Number(b.arrive) >= 480 && Number(b.arrive) <= 600)) return fail('BAD_INPUT')
      return { type: 'whatIf', arrive: b.arrive as number | null, fresh: b.fresh !== false }
    }
    case 'askPartner': {
      if (!partners.includes(b.partner as Partner)) return fail('BAD_INPUT')
      return { type: 'askPartner', partner: b.partner as Partner, allow: b.allow === true, ...(b.by === 'assistant' ? { by: 'assistant' as const } : {}) }
    }
    case 'facts': {
      const p = b.patch as Partial<Facts> | undefined, keys = Object.keys(p ?? {})
      if (!p || typeof p !== 'object' || !keys.length) return fail('BAD_INPUT')
      if (keys.some(k => ['scanner7', 'interpreter14', 'interpreter21', 'pickup'].includes(k))) return fail('PROVIDER_OWNED')
      const patch: Partial<Facts> = {}
      for (const k of keys) {
        if (k === 'clearance' && typeof p.clearance === 'boolean') patch.clearance = p.clearance
        else if (k === 'finish' && Number.isInteger(p.finish) && p.finish! >= 660 && p.finish! <= 900) patch.finish = p.finish
        else if (k === 'interrupted' && (p.interrupted === null || names.includes(p.interrupted!))) patch.interrupted = p.interrupted
        else return fail('BAD_INPUT')
      }
      return { type: 'facts', patch }
    }
    case 'confirm': return { type: 'confirm', id: str(b.id), rev: Number.isInteger(b.rev) ? Number(b.rev) : fail('BAD_INPUT') as never, staff: b.staff === true }
    default: return fail(['accept', 'decline', 'correct'].includes(String(b.type)) ? 'FORBIDDEN' : 'BAD_INPUT') // Staff cannot answer for a patient.
  }
}

export function clinicRoutes(db: Db): { routes: Routes; close: () => void } {
  // Open pages per room. An event says only "something changed". The page then re-reads through its own session.
  // The database says what changed, so it does not matter which server process made the change.
  const listeners = new Map<string, Set<Listener>>()
  const hint = async (room: string) => {
    const set = listeners.get(room); if (!set?.size) return
    const [now] = await db.q<NonNullable<Listener['at']>>('SELECT r.generation, r.rev, r.notice, (SELECT count(*)::int FROM events e WHERE e.room_id = r.id AND e.generation = r.generation) AS n FROM rooms r WHERE r.id = $1', [room])
    if (!now) return
    for (const l of set) {
      const was = l.at, tell = (data: Record<string, unknown>) => l.res.write(`data: ${JSON.stringify(data)}\n\n`); l.at = now
      if (was && now.generation !== was.generation) { tell({ reset: true }); continue }
      for (const [partner, revision] of Object.entries(now.notice)) if (revision !== was?.notice[partner as Partner]) tell({ partner, revision })
      if (now.rev !== was?.rev || now.n !== was.n) tell({ rev: now.rev, n: now.n })
    }
  }
  const nudge = (room: string) => { void hint(room).catch(e => console.error('clinic events:', e.message)) }
  // One process hears its own changes at once. This finds the ones made by another.
  const look = setInterval(() => { for (const room of listeners.keys()) nudge(room) }, process.env.VERCEL ? 1000 : 5000)
  const beat = setInterval(() => { for (const set of listeners.values()) for (const l of set) l.res.write(': still here\n\n') }, 20_000)
  look.unref(); beat.unref()

  const load = async (c: Sql, row: Row): Promise<Room> => {
    const { rows } = await c.query<{ entry: Room['log'][number] }>('SELECT entry FROM events WHERE room_id = $1 AND generation = $2 ORDER BY seq', [row.id, row.generation])
    return { ...row.state, log: rows.map(r => r.entry) }
  }
  const save = async (c: Sql, row: Row, was: Room | null, r: Room) => {
    const { log, ...state } = r
    await c.query('UPDATE rooms SET state = $2, rev = $3 WHERE id = $1', [row.id, JSON.stringify(state), r.rev])
    // Usually an append. A what-if slider being dragged rewrites its own last line.
    const from = log.findIndex((e, i) => e !== was?.log[i])
    for (const e of from < 0 ? [] : log.slice(from))
      await c.query('INSERT INTO events (room_id, generation, seq, entry) VALUES ($1, $2, $3, $4) ON CONFLICT (room_id, generation, seq) DO UPDATE SET entry = excluded.entry', [row.id, row.generation, e.n, JSON.stringify(e)])
    if (r.rev !== was?.rev && !r.receipt) {
      const p = currentPlan(r, Date.now())
      await c.query('INSERT INTO proposals (room_id, generation, rev, slots, open_slot, quote) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING', [row.id, row.generation, r.rev, p.slots, p.open, r.seen ? JSON.stringify(r.seen) : null])
    }
  }
  const seed = async (c: Sql, row: Row) => {
    for (const [i, n] of names.entries()) await c.query('INSERT INTO visits (room_id, generation, person, original_slot, slot) VALUES ($1, $2, $3, $4, $4)', [row.id, row.generation, n, i + 1])
    await save(c, row, null, { ...row.state, log: newRoom(Date.now(), true, row.scenario).log })
  }
  const freshState = (scenario: string) => { const { log: _log, ...s } = newRoom(Date.now(), true, scenario); return s }
  const alias = () => `DEMO_${code(10)}` // Public and random. It points at a synthetic request and unlocks nothing.

  const staffRoom = async (c: Ctx): Promise<Row> => {
    const t = cookie(c.req, staffCookie)
    const [row] = t ? await db.q<Row>('SELECT * FROM rooms WHERE token_hash = $1 AND expires_at > now()', [hash(t)]) : []
    return row ?? (() => { throw new HttpError(401, 'FORBIDDEN') })()
  }
  const invite = (row: Row, partner: PartnerSite, generation: number) => {
    if (!partners.includes(partner)) return fail('BAD_INPUT')
    if (generation !== row.generation) return fail('OLD_ROOM')
    if (row.state.asked[partner] === undefined) return fail('NO_REQUEST')
    limit(`invite:${row.id}`, 20)
    return call(partner, origins[partner], '/api/invites', { scenario: row.scenario })
  }
  /** Locks the room, applies `f`, and stores the result with everything it implies, or changes nothing at all. */
  const change = async (id: string, generation: number, f: (r: Room, row: Row, sql: Sql) => Promise<Room>) => {
    const out = await db.tx(async sql => {
      const { rows: [row] } = await sql.query<Row>('SELECT * FROM rooms WHERE id = $1 AND expires_at > now() FOR UPDATE', [id])
      if (!row || row.generation !== generation) return fail('OLD_ROOM')
      const was = await load(sql, row)
      let next: Room
      try { next = await f(was, row, sql) } catch (e) { if (e instanceof Error && !(e instanceof HttpError) && e.message in errorText) return fail(e.message); throw e }
      if (next !== was) await save(sql, row, was, next)
      return { row, room: next, changed: next !== was }
    })
    if (out.changed) nudge(id)
    return out
  }
  /** Reads one partner at its source and applies what it says. Nothing happens without a stored yes. */
  const follow = (id: string, generation: number, partner: PartnerSite, claimed: number, seen: (answered: boolean) => void = () => {}) => change(id, generation, async (r, at) => {
    // Checked before contact. Without a stored yes, this request ends here and the partner sees nothing.
    if (r.asked[partner] === undefined || (partner === 'mobility' && r.step !== 'contacted')) return fail('NO_REQUEST')
    const a = verified(partner, at.scenario, await source(partner, at.scenario), claimed, r)
    seen(!!a)
    return a ? act(r, a, Date.now()) : r
  })
  type Held = { partner: PartnerSite; id: string }
  /** All of them, or none. If one partner says no or does not answer, what the others reserved is given back. */
  const reserve = async (scenario: string, operation: string, wants: { partner: Partner; rev: number; items: string[] }[]): Promise<Held[]> => {
    const all = await Promise.all(wants.map(async ({ partner, rev, items }) => ({ partner, out: await call(partner, origins[partner], '/api/reservations', { scenario, operation, revision: rev, items }).catch(() => null) })))
    if (all.every(x => x.out?.ok)) return all.map(x => ({ partner: x.partner, id: String(x.out!.id) }))
    await release(scenario, operation, wants.map(w => w.partner))
    return fail(all.some(x => !x.out) ? 'NOT_RESERVED' : 'CONFLICT')
  }
  const release = (scenario: string, operation: string, from: PartnerSite[]) => Promise.all(from.map(p => call(p, origins[p], '/api/reservations/release', { scenario, operation }).catch(() => {})))
  const view = (row: Row, room: Room) => ({
    generation: row.generation, now: Date.now(), room, phone: !!phoneOrigin, dates: days,
    partners: Object.fromEntries(partners.map(p => [p, { origin: origins[p], network: `${origins[p]}/${networkOf[p]}`, tool: toolOf[p] }]))
  })
  const generationOf = (c: Ctx) => Number.isInteger(c.body.generation) ? Number(c.body.generation) : fail('BAD_INPUT') as never
  const current = async (c: Ctx) => {
    const row = await staffRoom(c)
    const out = await change(row.id, row.generation, async r => act(r, { type: 'tick' }, Date.now())) // Notes an expiry the first time anyone looks.
    return view(out.row, out.room)
  }

  const patient = async (c: Ctx) => {
    const t = /^Bearer ([\w-]{20,64})$/.exec(c.req.headers.authorization ?? '')?.[1]
    const [p] = t ? await db.q<{ room_id: string; generation: number; person: Person; live: boolean }>(
      'SELECT l.room_id, l.generation, l.person, l.generation = r.generation AS live FROM patient_links l JOIN rooms r ON r.id = l.room_id WHERE l.token_hash = $1 AND r.expires_at > now()', [hash(t)]) : []
    if (!p) throw new HttpError(401, 'FORBIDDEN')
    if (!p.live) return fail('OLD_ROOM')
    return p
  }

  /** Adds the partner requests this answer needed, with their measured times. */
  const withCalls = (f: (c: Ctx) => Promise<unknown>) => (c: Ctx) => { const list: Hop[] = []; return hops.run(list, async () => {
    try { const out = await f(c) as object | undefined; return out && { ...out, calls: list } } catch (e) { if (e instanceof HttpError) e.hops = list; throw e }
  }) }
  const routes: Routes = [
    ['POST', /^\/api\/room$/, async c => {
      if (cookie(c.req, staffCookie)) try { return await current(c) } catch { /* Expired or unknown. Start a new one. */ }
      limit(`room:${c.ip}`, Number(process.env.ROOMS_PER_MINUTE) || 30) // The browser tests open more than that from one address.
      await db.q('DELETE FROM rooms WHERE expires_at < now()')
      const t = token(), scenario = alias()
      const row: Row = { id: randomUUID(), generation: 1, scenario, rev: 1, state: freshState(scenario), expires_at: new Date(Date.now() + roomLifetime) }
      const room = await db.tx(async s => {
        await s.query('INSERT INTO rooms (id, token_hash, scenario, rev, state, expires_at) VALUES ($1, $2, $3, 1, $4, $5)', [row.id, hash(t), scenario, JSON.stringify(row.state), row.expires_at])
        await seed(s, row); return load(s, row)
      })
      setCookie(c.res, staffCookie, t, roomLifetime / 1000)
      return view(row, room)
    }],
    ['GET', /^\/api\/room$/, current],
    ['POST', /^\/api\/reset$/, withCalls(async c => {
      const { id, generation, scenario, state } = await staffRoom(c)
      const next = alias()
      const row = await db.tx(async s => {
        const { rows: [r] } = await s.query<Row>('UPDATE rooms SET generation = generation + 1, scenario = $3, rev = 1, state = $4, notice = DEFAULT WHERE id = $1 AND generation = $2 RETURNING *', [id, generation, next, JSON.stringify(freshState(next))])
        if (!r) return fail('OLD_ROOM')
        await seed(s, r); return r
      })
      // Ends any desk session on the old request. The reset stands even if a partner cannot be told.
      await Promise.all((Object.keys(state.asked) as PartnerSite[]).map(p => call(p, origins[p], '/api/requests/close', { scenario }).catch(() => {})))
      nudge(id)
      return view(row, { ...row.state, log: newRoom(Date.now(), true, next).log })
    })],
    ['POST', /^\/api\/act$/, withCalls(async c => {
      const row = await staffRoom(c), a = staffAction(c.body.action as Record<string, unknown> ?? {}), now = Date.now()
      limit(`act:${row.id}`, 240)
      let kept: { operation: string; from: PartnerSite[] } | null = null
      const out = await change(row.id, generationOf(c), async (r, at, sql) => {
        if (a.type === 'askPartner' && a.partner === 'mobility' && !a.by) return fail('BAD_INPUT') // Mobility uses the request itself.
        let next = act(r, a, Date.now()) // Refuses anything the room does not allow before a partner hears of it.
        if (a.type === 'confirm' && !r.receipt) {
          // Partners first: each reserves exactly the version everyone agreed to, or the clinic writes nothing.
          const wants = needed(r, Date.now()); kept = { operation: a.id, from: wants.map(w => w.partner) }
          next = act(r, { ...a, bookings: await reserve(at.scenario, a.id, wants) }, Date.now())
        }
        if (a.type === 'rebook') {
          const b = r.bookings!.find(x => x.partner === a.partner)!, operation = `${r.receipt!.id}-V${b.again}`, jo = r.receipt!.gains.find(g => g.person === 'Jo')?.to
          const [made] = await reserve(at.scenario, operation, [{ partner: a.partner, rev: b.again!, items: a.partner === 'mobility' ? ['Q7'] : a.partner === 'imaging' ? [r.backup?.state === 'used' ? 'S8' : 'S7'] : [jo === 1 ? 'I14' : 'I21'] }])
          next = act(r, { ...a, id: made.id }, Date.now())
        }
        if (a.type === 'askBackup' && a.allow) {
          await call('imaging', origins.imaging, '/api/requests', { scenario: at.scenario, wants: 'backup' })
          const said = verified('imaging', at.scenario, await source('imaging', at.scenario), 0)
          next = act(r, { ...a, free: said?.type === 'partnerFacts' && said.spare === true }, Date.now())
        }
        // Nothing leaves the clinic unless staff said yes, and the yes is stored only if the partner took the request.
        if (a.type === 'allow') await call('mobility', origins.mobility, '/api/requests', { ...rideRequest, scenario: at.scenario })
        if (a.type === 'askPartner' && a.allow && !a.by) await call(a.partner as PartnerSite, origins[a.partner], '/api/requests', { scenario: at.scenario, wants: 'availability' })
        if (a.type === 'confirm' && next.receipt && !r.receipt) {
          for (const g of next.receipt.gains) await sql.query('UPDATE visits SET slot = $4 WHERE room_id = $1 AND generation = $2 AND person = $3', [at.id, at.generation, g.person, g.to])
          await sql.query('INSERT INTO operations (room_id, generation, operation_id, rev, receipt) VALUES ($1, $2, $3, $4, $5)', [at.id, at.generation, a.id, a.rev, JSON.stringify(next.receipt)])
        }
        return next
      }).catch(async e => { // The clinic wrote nothing, so partners must not keep something for it.
        if (kept) {
          const [written] = await db.q('SELECT 1 FROM operations WHERE room_id = $1 AND generation = $2 AND operation_id = $3', [row.id, row.generation, kept.operation]).catch(() => [true])
          if (!written) await release(row.scenario, kept.operation, kept.from)
        }
        throw e
      })
      // "Lose the reply" is a real lost reply: the change is stored and the connection is cut before any answer.
      if (a.type === 'confirm' && out.changed && out.room.unknown === a.id && out.room.receipt!.at >= now) { c.res.destroy(); return undefined }
      return view(out.row, out.room)
    })],
    ['POST', /^\/api\/read$/, withCalls(async c => {
      const row = await staffRoom(c), partner = c.body.partner as PartnerSite, claimed = Number(c.body.revision ?? 0)
      limit(`act:${row.id}`, 240)
      if (!partners.includes(partner) || !Number.isInteger(claimed)) return fail('BAD_INPUT')
      let answered = true
      const out = await follow(row.id, generationOf(c), partner, claimed, a => { answered = a })
      return { ...view(out.row, out.room), answered }
    })],
    ['POST', /^\/api\/invite$/, async c => invite(await staffRoom(c), c.body.partner as PartnerSite, generationOf(c))],
    // The same invitation as a plain link. A script that opens a tab can be blocked without a word; a link cannot.
    // Only this site's own pages carry the cookie (SameSite=Strict), and all it does is hand staff a fresh one-time address.
    ['GET', /^\/api\/go\/(mobility|imaging|language)$/, async (c, partner) => {
      try {
        const made = await invite(await staffRoom(c), partner as PartnerSite, Number(c.url.searchParams.get('g')))
        c.res.writeHead(302, { location: String(made.url), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }).end()
      } catch (e) {
        const known = e instanceof HttpError ? e : new HttpError(500, 'SERVER')
        c.res.writeHead(known.status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(`<!DOCTYPE html><html lang="en"><meta name="viewport" content="width=device-width"><title>The desk could not open</title><body style="font:18px/1.6 system-ui;max-width:34em;margin:18vh auto;padding:0 24px"><h1 style="font-size:30px;line-height:1.2">The desk could not open.</h1><p>${known.message === 'TOO_MANY' ? 'It was opened many times in a short while. Wait a minute, then press the button again.' : 'This request has changed or ended since the button was drawn. Close this tab, reload the clinic page and press the button again.'}</p><p>Nothing was sent and no booking was changed.</p><p><a href="/app">Open the clinic page</a></p></body></html>`)
      }
      return undefined
    }],
    ['GET', /^\/api\/events$/, async c => {
      const row = await staffRoom(c), set = listeners.get(row.id) ?? new Set<Listener>(), me: Listener = { res: c.res }
      if (set.size >= 12) return fail('TOO_MANY')
      listeners.set(row.id, set.add(me))
      c.res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }).write(': connected\n\n')
      nudge(row.id)
      if (process.env.VERCEL) setTimeout(() => c.res.end(), 240_000).unref() // Ends before the host cuts it. The page reconnects by itself.
      c.res.on('close', () => { set.delete(me); if (!set.size) listeners.delete(row.id) })
      return undefined
    }],
    ['POST', /^\/api\/notices$/, async c => {
      signed('clinic', c)
      const { partner, scenario, revision } = c.body
      const [row] = await db.q<Row>('SELECT * FROM rooms WHERE scenario = $1', [scenario])
      if (row && partners.includes(partner as PartnerSite) && Number.isInteger(revision) && row.state.asked[partner as Partner] !== undefined) {
        await db.q('UPDATE rooms SET notice = notice || jsonb_build_object($2::text, $3::int) WHERE id = $1', [row.id, partner, revision]); nudge(row.id)
        // Once visits are booked, nobody may be looking at this page. The server reads the change itself, so patients and staff both learn of it.
        if (row.state.receipt) await follow(row.id, row.generation, partner as PartnerSite, Number(revision)).catch(() => {})
      }
      return { ok: true }
    }],
    // Demo stand-in for the clinic's own way of reaching patients. Each link opens one person's page and nothing else.
    ['POST', /^\/api\/patient-links$/, async c => {
      const row = await staffRoom(c)
      if (generationOf(c) !== row.generation) return fail('OLD_ROOM')
      limit(`links:${row.id}`, 30)
      const made = names.map(n => [n, token()] as const)
      await db.tx(async s => { for (const [n, t] of made) await s.query('INSERT INTO patient_links (token_hash, room_id, generation, person) VALUES ($1, $2, $3, $4)', [hash(t), row.id, row.generation, n]) })
      return { links: Object.fromEntries(made) }
    }],
    ['GET', /^\/api\/patient$/, async c => {
      const p = await patient(c), out = await change(p.room_id, p.generation, async r => act(r, { type: 'tick' }, Date.now()))
      return { now: Date.now(), case: patientCase(out.room, Date.now(), p.person) }
    }],
    ['POST', /^\/api\/patient\/decision$/, async c => {
      const p = await patient(c), { revision, decision } = c.body
      limit(`decide:${p.room_id}:${p.person}`, 60)
      if (!contracts.decision(c.body)) return fail('BAD_INPUT')
      const out = await change(p.room_id, p.generation, async (r, row, sql) => {
        if (c.body.proposalId !== row.scenario && c.body.proposalId !== 'CURRENT') return fail('BAD_INPUT')
        if (!votable(r, Date.now()) && r.rev !== revision) return fail('CONFLICT')
        const next = act(r, { type: decision as 'accept' | 'decline', who: p.person, rev: Number(revision) }, Date.now())
        if (next !== r) await sql.query('INSERT INTO decisions (room_id, generation, rev, person, decision) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (room_id, generation, rev, person) DO UPDATE SET decision = excluded.decision, decided_at = now()', [row.id, row.generation, revision, p.person, decision])
        return next
      })
      return { now: Date.now(), case: patientCase(out.room, Date.now(), p.person) }
    }],
    // One of three fixed choices about the offered date. There is no text field, so nothing private can be written here.
    ['POST', /^\/api\/patient\/correction$/, async c => {
      const p = await patient(c), { revision, what } = c.body
      limit(`decide:${p.room_id}:${p.person}`, 60)
      if (!Number.isInteger(revision) || !['date', 'travel', 'support'].includes(String(what))) return fail('BAD_INPUT')
      const out = await change(p.room_id, p.generation, async r => act(r, { type: 'correct', who: p.person, what: what as Topic, rev: Number(revision) }, Date.now()))
      return { now: Date.now(), case: patientCase(out.room, Date.now(), p.person) }
    }]
  ]
  return { routes, close: () => { clearInterval(beat); clearInterval(look); for (const set of listeners.values()) for (const l of set) l.res.end() } }
}
