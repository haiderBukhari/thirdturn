/**
 * The outage drill. Three clinics, fifty synthetic people, one failed scanner.
 * Pure and deterministic: the same seed and the same outage always give the same answer.
 * People whose own scan failed come first. Everyone else is frozen unless they asked for earlier dates.
 */
export interface Size { clinics: number; people: number; times: string[] }
export interface Slot { id: number; clinic: number; day: number; time: number; staffed: boolean }
export interface Guest { id: string; type: 1 | 2; clinics: number[]; days: number[]; early: boolean; booked: number; cancelled: boolean; refuses: number[] }
export interface World { seed: number; size: Size; slots: Slot[]; people: Guest[] }
export interface Outage { clinic: number; from: number; days: number }
export type Policy = 'first' | 'ahead'
/** 1 rehomes interrupted people. 2 offers earlier dates. 3 is a slot freed in step 2 that goes to someone still waiting. */
export type Step = 1 | 2 | 3
export interface Offer { step: Step; person: number; slot: number; yes: boolean }
export interface Move { step: Step; person: number; from: number; to: number }
export interface Result { policy: Policy; interrupted: number[]; offers: Offer[]; moves: Move[]; /** Offers and moves together, in the order they happened. */ trail: (Offer | Move)[]; /** Slot per person after step 1. */ rehomed: (number | null)[]; /** Slot per person at the end. */ final: (number | null)[]; unresolved: number[] }

export const REGIONAL: Size = { clinics: 3, people: 50, times: ['09:00', '11:00', '14:00'] }
export const LARGE: Size = { clinics: 12, people: 500, times: ['08:00', '09:30', '11:00', '13:00', '14:30', '16:00'] }
/** Scanning runs Tuesday to Thursday for three weeks from January 12, 2027. Values are days after the first one. */
export const OFFSETS = [0, 1, 2, 7, 8, 9, 14, 15, 16]
const WEEKDAY = ['Tue', 'Wed', 'Thu']
export const dayName = (d: number) => `${WEEKDAY[d % 3]}, Jan ${12 + OFFSETS[d]}`
export const shortDay = (d: number) => `Jan ${12 + OFFSETS[d]}`
export const clinicName = (c: number, size: Size = REGIONAL) => size.clinics === 3 ? ['North', 'Central', 'South'][c] : `Clinic ${c + 1}`
/** Two providers. Imaging A does scan types 1 and 2, Imaging B only type 1. */
export const provider = (clinic: number): 'A' | 'B' => clinic % 2 ? 'B' : 'A'
export const slotName = (w: World, id: number) => { const s = w.slots[id]; return `${dayName(s.day)} at ${w.size.times[s.time]}, ${clinicName(s.clinic, w.size)}` }
export const list = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`

/** Small seeded generator (mulberry32). Good enough for fixtures, not for secrets. */
export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const shuffle = <T>(a: T[], next: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export function makeWorld(seed: number, size: Size = REGIONAL): World {
  if (!Number.isInteger(seed) || seed < 0) throw new TypeError('Seed must be a whole number')
  const next = random(seed), slots: Slot[] = []
  for (let clinic = 0; clinic < size.clinics; clinic++) for (let day = 0; day < OFFSETS.length; day++) for (let time = 0; time < size.times.length; time++) slots.push({ id: slots.length, clinic, day, time, staffed: false })
  // Staffed sessions: one per person and roughly a fifth to spare. The rest have no staff and are never used.
  const open = shuffle(slots.map(s => s.id), next).slice(0, Math.min(slots.length, Math.round(size.people * 1.2)))
  for (const id of open) slots[id].staffed = true
  const digits = String(size.people).length
  const people = open.slice(0, size.people).map((booked, i): Guest => {
    const own = slots[booked], type = provider(own.clinic) === 'A' && next() < .35 ? 2 : 1
    const clinics = slots.filter(s => s.day === 0 && s.time === 0).map(s => s.clinic).filter(c => c === own.clinic || next() < (size.clinics === 3 ? .4 : .15))
    const days = OFFSETS.map((_, d) => d).filter(d => d === own.day || next() < .34)
    const early = next() < .4, cancelled = next() < .06
    const refuses = slots.filter(s => next() < .15 && s.id !== booked).map(s => s.id)
    return { id: `P-${String(i + 1).padStart(digits, '0')}`, type, clinics, days, early, booked, cancelled, refuses }
  })
  return { seed, size, slots, people }
}

export const offline = (o: Outage, s: Slot) => s.clinic === o.clinic && s.day >= o.from && s.day < o.from + o.days
/** A slot this person may use: a clinic they can reach, a date they gave us, and a scanner that does their scan type. */
export const fits = (p: Guest, s: Slot) => s.staffed && p.clinics.includes(s.clinic) && p.days.includes(s.day) && (p.type === 1 || provider(s.clinic) === 'A')
const byDate = (w: World) => (a: number, b: number) => w.slots[a].day - w.slots[b].day || w.slots[a].time - w.slots[b].time || a - b

/**
 * Exact assignment (Hungarian method, shortest augmenting paths). Every row gets one column, no column is used twice,
 * and the total is the highest possible. Use null for a pair that is not allowed. Needs at least one full assignment.
 */
export function assign(value: (number | null)[][]): number[] {
  const n = value.length, m = value[0]?.length ?? 0, NO = 1e13
  if (!n) return []
  const u = new Float64Array(n + 1), v = new Float64Array(m + 1), row = new Int32Array(m + 1), way = new Int32Array(m + 1)
  for (let i = 1; i <= n; i++) {
    row[0] = i; let j0 = 0
    const min = new Float64Array(m + 1).fill(Infinity), used = new Uint8Array(m + 1)
    do {
      used[j0] = 1
      const r = value[row[j0] - 1], base = u[row[j0]]
      let delta = Infinity, j1 = 0
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const x = r[j - 1], cur = (x === null ? NO : -x) - base - v[j]
        if (cur < min[j]) { min[j] = cur; way[j] = j0 }
        if (min[j] < delta) { delta = min[j]; j1 = j }
      }
      for (let j = 0; j <= m; j++) if (used[j]) { u[row[j]] += delta; v[j] -= delta } else min[j] -= delta
      j0 = j1
    } while (row[j0])
    do { const j1 = way[j0]; row[j0] = row[j1]; j0 = j1 } while (j0)
  }
  const out = new Array<number>(n).fill(-1)
  for (let j = 1; j <= m; j++) if (row[j]) out[row[j] - 1] = j - 1
  if (out.some((j, i) => j < 0 || value[i][j] === null)) throw new Error('NO_FULL_ASSIGNMENT')
  return out
}

export function solveRegion(w: World, o: Outage, policy: Policy): Result {
  const { slots, people } = w, order = byDate(w), gap = (a: number, b: number) => OFFSETS[slots[a].day] - OFFSETS[slots[b].day]
  const at: (number | null)[] = people.map(p => p.cancelled ? null : p.booked)
  const interrupted = people.flatMap((p, i) => !p.cancelled && offline(o, slots[p.booked]) ? [i] : [])
  for (const i of interrupted) at[i] = null
  const taken = new Set(at.filter(s => s !== null)), free = new Set(slots.filter(s => s.staffed && !offline(o, s) && !taken.has(s.id)).map(s => s.id))
  const trail: (Offer | Move)[] = [], answers = new Map<string, boolean>()
  // The answer is fixed by the seed, so both policies hear the same yes or no to the same question.
  const ask = (step: Step, person: number, slot: number) => {
    const key = `${person}:${slot}`, known = answers.get(key)
    if (known !== undefined) return known
    const yes = !people[person].refuses.includes(slot)
    answers.set(key, yes); trail.push({ step, person, slot, yes }); return yes
  }
  const open = (person: number, slot: number) => fits(people[person], slots[slot]) && answers.get(`${person}:${slot}`) !== false
  const place = (step: Step, person: number, to: number) => {
    const from = at[person]
    if (from !== null) free.add(from)
    free.delete(to); at[person] = to; trail.push({ step, person, from: from ?? people[person].booked, to })
  }
  const waiting = () => interrupted.filter(i => at[i] === null)

  /** First match: in arrival order, each person takes the first free slot they say yes to. Nothing is reconsidered. */
  const firstRehome = (step: Step) => { for (const i of waiting()) { const s = [...free].sort(order).find(s => open(i, s) && ask(step, i, s)); if (s !== undefined) place(step, i, s) } }
  const firstEarlier = () => {
    const moved = new Set<number>()
    for (let again = true; again;) {
      again = false
      for (const [i, p] of people.entries()) {
        if (!p.early || p.cancelled || moved.has(i) || interrupted.includes(i)) continue
        const s = [...free].sort(order).find(s => gap(at[i]!, s) > 0 && open(i, s) && ask(2, i, s))
        // The slot this frees is offered to anyone still without a date before it is offered to anyone else.
        if (s !== undefined) { place(2, i, s); firstRehome(3); moved.add(i); again = true }
      }
    }
  }
  /** Propose the best full plan, ask, drop what was refused and plan again. Nothing is final until every answer in it is a yes. */
  const settle = (plan: () => [number, number][], step: (i: number) => Step) => { for (;;) { const p = plan(); if (p.map(([i, s]) => ask(step(i), i, s)).every(Boolean)) return p } }
  /** Most interrupted people first, then the smallest change of date. */
  const aheadRehome = () => {
    const rows = waiting(), cols = [...free].sort(order), most = 17 * (rows.length + 1)
    for (const [i, s] of settle(() => assign(rows.map((i, r) => [
      ...cols.map(s => open(i, s) ? most - Math.abs(gap(people[i].booked, s)) : null), ...rows.map((_, c) => c === r ? 0 : null)]))
      .flatMap((c, r): [number, number][] => c < cols.length ? [[rows[r], cols[c]]] : []), () => 1)) place(1, i, s)
  }
  /** Most people still waiting, then most optional moves, then most days earlier. */
  const aheadEarlier = () => {
    const wait = waiting(), spare = [...free].sort(order), step = (i: number): Step => at[i] === null ? 3 : 2
    const all = people.flatMap((p, i) => p.early && !p.cancelled && !interrupted.includes(i) ? [i] : []), reach = [...spare, ...all.map(i => at[i]!)]
    const movers = all.filter(i => reach.some(s => gap(at[i]!, s) > 0 && open(i, s))), home = movers.map(i => at[i]!), cols = [...spare, ...home]
    const total = wait.length + movers.length + 1, most = 17 * total, first = most * total
    const plan = settle(() => assign([
      ...wait.map((i, r) => [...cols.map(s => open(i, s) ? first - Math.abs(gap(people[i].booked, s)) : null), ...wait.map((_, c) => c === r ? 0 : null)]),
      ...movers.map((i, r) => [...cols.map(s => s === home[r] ? 0 : gap(home[r], s) > 0 && open(i, s) ? most + gap(home[r], s) : null), ...wait.map(() => null)])])
      .flatMap((c, r): [number, number][] => { const i = r < wait.length ? wait[r] : movers[r - wait.length]; return c >= cols.length || cols[c] === at[i] ? [] : [[i, cols[c]]] }), step)
    // Carried out from the open slot backwards, so each person steps into a slot that is already empty.
    for (let rest = plan; rest.length;) { const ready = rest.filter(([, s]) => free.has(s)); for (const [i, s] of ready) place(step(i), i, s); rest = rest.filter(x => !ready.includes(x)) }
  }
  if (policy === 'first') firstRehome(1); else aheadRehome()
  const rehomed = at.slice()
  if (policy === 'first') firstEarlier(); else aheadEarlier()
  const offers = trail.filter(x => 'yes' in x), moves = trail.filter(x => 'to' in x)
  return { policy, interrupted, offers, moves, trail, rehomed, final: at, unresolved: waiting() }
}

export interface Counts { interrupted: number; rehomed: number; unresolved: number; optional: number; days: number; asked: number; offers: number }
/** Counts at the end, or after step 1 only. */
export function counts(w: World, r: Result, upTo: 1 | 3 = 3): Counts {
  const moves = r.moves.filter(m => m.step <= upTo), optional = moves.filter(m => m.step === 2), offers = r.offers.filter(x => x.step <= upTo), rehomed = moves.length - optional.length
  return { interrupted: r.interrupted.length, rehomed, unresolved: r.interrupted.length - rehomed, optional: optional.length,
    days: optional.reduce((n, m) => n + OFFSETS[w.slots[m.from].day] - OFFSETS[w.slots[m.to].day], 0), asked: new Set(offers.map(x => x.person)).size, offers: offers.length }
}

export interface RuleCheck { id: string; label: string; ok: boolean }
/** Checks a finished plan from the raw inputs. Shares no code with the two solvers, so a mistake there is caught here. */
export function validateRegion(w: World, o: Outage, r: Result): RuleCheck[] {
  const down = (id: number) => w.slots[id].clinic === o.clinic && w.slots[id].day >= o.from && w.slots[id].day <= o.from + o.days - 1
  const used = r.final.filter((s): s is number => s !== null), yes = new Set(r.offers.filter(x => x.yes).map(x => `${x.person}/${x.slot}`))
  const allowed = (p: Guest, id: number) => { const s = w.slots[id]; return s.staffed && p.days.indexOf(s.day) >= 0 && p.clinics.indexOf(s.clinic) >= 0 && !(p.type === 2 && s.clinic % 2 === 1) }
  const hit = w.people.map(p => !p.cancelled && down(p.booked))
  const every = (f: (p: Guest, i: number, s: number | null) => boolean) => r.final.length === w.people.length && w.people.every((p, i) => f(p, i, r.final[i]))
  // Follow a slot from its new owner to the slot that person left. It must end with someone interrupted, or with an owner who never moved.
  const passed = (id: number): boolean => { const who = r.final.indexOf(id); return who < 0 || !hit[who] && w.people[who].booked !== id && passed(w.people[who].booked) }
  return [
    { id: 'once', label: 'No slot is used twice', ok: new Set(used).size === used.length },
    { id: 'dates', label: 'Everyone is on a date, clinic and scanner they can use', ok: used.length > 0 && every((p, _, s) => s === null || allowed(p, s)) },
    { id: 'offline', label: 'Nobody is left on the failed scanner', ok: used.every(s => !down(s)) },
    { id: 'frozen', label: 'Unaffected bookings did not change', ok: every((p, i, s) => hit[i] || p.early || s === (p.cancelled ? null : p.booked)) },
    { id: 'later', label: 'Nobody who moved by choice went later', ok: every((p, i, s) => hit[i] || p.cancelled || s === p.booked || s !== null && w.slots[s].day < w.slots[p.booked].day) },
    { id: 'agreed', label: 'Every new date was offered and accepted', ok: every((p, i, s) => s === null || s === p.booked || yes.has(`${i}/${s}`) && p.refuses.indexOf(s) < 0) },
    { id: 'listed', label: 'Everyone without a date is on the staff list', ok: every((_, i, s) => (hit[i] && s === null) === r.unresolved.includes(i)) },
    { id: 'missed', label: 'No optional move was put ahead of a waiting person', ok: r.unresolved.every(i => w.slots.every(s => down(s.id) || !allowed(w.people[i], s.id) || !passed(s.id) || r.offers.some(x => x.person === i && x.slot === s.id && !x.yes))) }
  ]
}

/** Why one person ended where they did, in plain words. With upTo 1 it explains the state after step 1 only. */
export function because(w: World, o: Outage, r: Result, i: number, upTo: 1 | 3 = 3): string {
  const at = upTo === 1 ? r.rehomed : r.final, offers = r.offers.filter(x => x.step <= upTo)
  const p = w.people[i], now = at[i], refused = offers.filter(x => x.person === i && !x.yes).length
  const said = refused ? ` They said no to ${refused} other ${refused === 1 ? 'slot' : 'slots'} first.` : ''
  if (p.cancelled) return 'They cancelled before the outage, so their slot was free for someone else.'
  if (!r.interrupted.includes(i)) {
    if (now !== p.booked) return `They asked for earlier dates, and this one was free after everyone interrupted had been looked after.${said}`
    if (p.early && upTo === 1) return 'They asked for earlier dates. Those are offered after everyone who lost a scan has been looked after.'
    return p.early ? `They asked for earlier dates, but no suitable slot opened up. Their booking stays as it was.${refused ? ` They said no to ${refused} ${refused === 1 ? 'offer' : 'offers'}.` : ''}`
      : 'Their scanner works and they did not ask to move, so nobody touched this booking.'
  }
  if (now !== null) return `Their scanner failed. This slot was free, on a date they gave us, at a clinic they can reach.${said}`
  const could = w.slots.filter(s => fits(p, s) && !offline(o, s)), no = could.filter(s => p.refuses.includes(s.id) && offers.some(x => x.person === i && x.slot === s.id))
  const rivals = could.flatMap(s => { const who = at.findIndex((x, q) => x === s.id && r.interrupted.includes(q)); return who < 0 ? [] : [w.people[who].id] })
  const name = clinicName(o.clinic, w.size), other = p.clinics.some(c => c !== o.clinic && (p.type === 1 || provider(c) === 'A'))
  if (!could.length) return p.days.every(d => d >= o.from && d < o.from + o.days) && !other
    ? `They can only come on ${list(p.days.map(shortDay))}, when the ${name} scanner is offline. No other clinic they can reach does their scan.`
    : 'No clinic they can reach has a session for their scan on the dates they gave us.'
  const parts = [no.length ? `They said no to ${no.length === 1 ? 'one slot' : `${no.length} slots`} that fit.` : '',
    rivals.length ? `${rivals.length === 1 ? 'One slot that fit' : `${rivals.length} slots that fit`} went to ${list(rivals)}, who lost ${rivals.length === 1 ? 'a scan' : 'scans'} too.` : '',
    could.length > no.length + rivals.length ? `${no.length + rivals.length ? 'Every other' : 'Every'} slot on their dates is taken.` : '']
  return parts.filter(Boolean).join(' ')
}

export interface Entry { step: 0 | Step; text: string; bad?: boolean }
/** What was done, in the order it was done. */
export function eventLog(w: World, o: Outage, r: Result): Entry[] {
  const out: Entry[] = [], when = o.days === 1 ? dayName(o.from) : `${dayName(o.from)} to ${dayName(Math.min(8, o.from + o.days - 1))}`
  for (const p of w.people) if (p.cancelled) out.push({ step: 0, text: `${p.id} cancelled ${slotName(w, p.booked)}${offline(o, w.slots[p.booked]) ? '' : '. That slot is free'}.` })
  out.push({ step: 0, bad: true, text: `${clinicName(o.clinic, w.size)} scanner offline, ${when}. ${r.interrupted.length} ${r.interrupted.length === 1 ? 'person loses' : 'people lose'} their scan.` })
  const staff = (text: string) => { for (const i of r.interrupted) if (r.rehomed[i] === null) out.push({ step: 1, bad: true, text: `${w.people[i].id} ${text}` }) }
  let told = false
  for (const x of r.trail) {
    if (x.step > 1 && !told) { staff('has no new date yet. On the staff list.'); told = true }
    const who = w.people[x.person].id
    if ('to' in x) out.push({ step: x.step, text: `${who} ${x.step === 2 ? 'comes earlier' : 'has a new date'}: ${slotName(w, x.to)}, instead of ${slotName(w, x.from)}.` })
    else if (!x.yes) out.push({ step: x.step, text: `${who} was offered ${slotName(w, x.slot)} and said no.` })
  }
  if (!told) staff('has no new date yet. On the staff list.')
  return out
}

/** A short code for a whole result. Equal codes mean the replay did exactly the same thing. */
export function fingerprint(r: Result): string {
  let h = 0x811c9dc5
  for (const c of JSON.stringify([r.policy, r.final, r.rehomed, r.offers.map(x => [x.step, x.person, x.slot, +x.yes])])) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6).toUpperCase()
}
