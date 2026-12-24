// One morning, separate from the weekly story. Every result is derived from the times below by trying every scan order.
import { hhmm } from './fixture.ts'

export type Name = 'Mina' | 'Bilal' | 'Jo'
export type RouteId = 'shuttle' | 'paid'
export const DATE = { now: 'February 4', early: 'January 7', weeksSooner: (Date.UTC(2027, 1, 4) - Date.UTC(2027, 0, 7)) / (7 * 864e5) }
export const SCANS = [540, 570, 600] // 09:00, 09:30, 10:00
export const BOOKED = { Bilal: 570, Jo: 600 } as const
export const RULES = {
  checkIn: 10, scan: 20, results: 30, // minutes
  specialist: 660, deskCloses: 650, pickup: 750, toPickup: 15,
  /** Bilal and Jo may be asked to come this much earlier at most, and never later. */
  shift: 30
}
export const PAID = { arrive: 525, fare: 18 } // 08:45, CAD 18

export interface Facts {
  shuttle: number
  /** People who already said no to moving. */
  declines: ('Bilal' | 'Jo')[]
  /** Whether the interpreter can also cover an earlier scan for Jo. */
  interpreter: boolean
  /** The most Mina would pay. null means nobody has asked, and that is never read as a yes. */
  budget: number | null
  /** Latest time the specialist visit could end. */
  finish: number
}
export const FACTS: Facts = { shuttle: 585, declines: [], interpreter: true, budget: null, finish: 720 }

export type Order = Record<Name, number>
export const movers = (o: Order) => (['Bilal', 'Jo'] as const).filter(n => o[n] !== BOOKED[n])

/** Every scan order the clinic could honestly propose. Rides, money and the trip home are checked later. */
export function orders(f: Facts): Order[] {
  const all = SCANS.flatMap(Mina => SCANS.flatMap(Bilal => SCANS.map(Jo => ({ Mina, Bilal, Jo }))))
  return all.filter(o => new Set([o.Mina, o.Bilal, o.Jo]).size === 3
    && o.Mina + RULES.scan + RULES.results <= RULES.deskCloses
    && (['Bilal', 'Jo'] as const).every(n => o[n] <= BOOKED[n] && BOOKED[n] - o[n] <= RULES.shift)
    && movers(o).every(n => !f.declines.includes(n) && (n !== 'Jo' || f.interpreter)))
}
/** Latest arrival for each group of people who would have to move, fewest people first. */
export const ladder = (f: Facts) => orders(f).map(o => ({ latest: o.Mina - RULES.checkIn, moves: movers(o) }))
  .sort((a, b) => a.moves.length - b.moves.length || b.latest - a.latest)
  .filter((r, i, all) => !all.slice(0, i).some(q => q.latest >= r.latest))
export const latestFinish = RULES.pickup - RULES.toPickup

export type Reason = 'finish' | 'refused' | 'fare' | 'arrival'
export interface Outcome {
  id: RouteId; works: boolean; reason: Reason | null; why: string
  arrive: number; fare: number
  /** Latest arrival that still reaches a scan, given who may move. */
  deadline: number
  people: { name: Name; before: number | null; after: number | null }[]
  others: ('Bilal' | 'Jo')[]
  /** Mina's own morning, or null when Mina keeps the original date. */
  visit: { scan: number; scanEnds: number; atDesk: number; specialist: number; ends: number; pickup: number } | null
  date: string
}

const names = (a: string[]) => a.join(' and ')
function lateText(f: Facts, arrive: number, deadline: number) {
  const late = arrive - deadline, stuck = f.declines.filter(n => n !== 'Jo' || f.interpreter)
  const cause = stuck.length ? `${names(stuck)} ${stuck.length > 1 ? 'are' : 'is'} not moving` : ''
  const why = [cause, f.interpreter ? '' : 'Jo cannot move without the interpreter'].filter(Boolean).join(', and ')
  return `${why ? why + '. ' : ''}Mina would have to arrive by ${hhmm(deadline)}. The shuttle comes at ${hhmm(arrive)}, ${late} ${late === 1 ? 'minute' : 'minutes'} too late.`
}

export function outcome(id: RouteId, f: Facts, refused: RouteId[] = []): Outcome {
  const { arrive, fare } = id === 'paid' ? PAID : { arrive: f.shuttle, fare: 0 }
  // The paid ride is only offered as a way to leave everyone else alone.
  const possible = orders(f).filter(o => id === 'shuttle' || !movers(o).length)
  const deadline = Math.max(...possible.map(o => o.Mina)) - RULES.checkIn
  const best = possible.filter(o => arrive <= o.Mina - RULES.checkIn).sort((a, b) => movers(a).length - movers(b).length || a.Mina - b.Mina)[0]
  const reason: Reason | null = f.finish > latestFinish ? 'finish' : refused.includes(id) ? 'refused'
    : f.budget !== null && fare > f.budget ? 'fare' : !best ? 'arrival' : null
  const o = reason ? null : best
  const why = reason === 'finish' ? `The visit could run until ${hhmm(f.finish)}. The ride home leaves at ${hhmm(RULES.pickup)}, so Mina could not get home.`
    : reason === 'refused' ? 'Mina said no to this one. Nobody asks why.'
    : reason === 'fare' ? `The ride costs CAD ${fare}. The most Mina would pay is CAD ${f.budget}.`
    : reason === 'arrival' ? lateText(f, arrive, deadline) : ''
  return {
    id, works: !reason, reason, why, arrive, fare, deadline,
    people: [{ name: 'Mina', before: null, after: o ? o.Mina : null }, ...(['Bilal', 'Jo'] as const).map(name => ({ name, before: BOOKED[name], after: o ? o[name] : BOOKED[name] }))],
    others: o ? movers(o) : [],
    visit: o && { scan: o.Mina, scanEnds: o.Mina + RULES.scan, atDesk: o.Mina + RULES.scan + RULES.results, specialist: RULES.specialist, ends: f.finish, pickup: RULES.pickup },
    date: o ? DATE.early : DATE.now
  }
}

export interface Receipt { id: string; route: RouteId; fare: number; visit: NonNullable<Outcome['visit']>; people: Outcome['people'] }
export interface Day { facts: Facts; pick: RouteId | null; yes: Name[]; refused: RouteId[]; cleared: boolean; receipt: Receipt | null }
export type Step =
  | { type: 'set'; facts: Partial<Facts>; pick?: RouteId }
  | { type: 'pick'; route: RouteId }
  | { type: 'answer'; who: Name; yes: boolean }
  | { type: 'confirm' }
  | { type: 'case'; id: CaseId }
  | { type: 'reset' }
export type CaseId = 'late' | 'budget' | 'finish'
/** The three guardrails. Mina keeps February 4 in each. */
export const cases: { id: CaseId; label: string; note: string; facts: Partial<Facts>; pick: RouteId }[] = [
  { id: 'late', label: 'One minute too late', note: 'Jo says no, the shuttle comes at 09:21 and Mina does not want to pay.', facts: { declines: ['Jo'], shuttle: 561, budget: 0 }, pick: 'shuttle' },
  { id: 'budget', label: 'No money for a ride', note: 'Jo says no, the shuttle stays at 09:45 and the most Mina would pay is CAD 0.', facts: { declines: ['Jo'], budget: 0 }, pick: 'paid' },
  { id: 'finish', label: 'No way home', note: 'The visit could run until 13:00, after the 12:30 ride home.', facts: { finish: 780 }, pick: 'shuttle' }
]
export const newDay = (): Day => ({ facts: FACTS, pick: null, yes: [], refused: [], cleared: false, receipt: null })
export const chosen = (d: Day) => d.pick && outcome(d.pick, d.facts, d.refused)
/** Mina first, so nobody else is asked for nothing. */
export const asks = (o: Outcome): Name[] => o.works ? ['Mina', ...o.others] : []
export const nextAsk = (d: Day): Name | null => { const o = chosen(d); return o && !d.receipt ? asks(o).find(n => !d.yes.includes(n)) ?? null : null }

export function step(d: Day, s: Step): Day {
  if (s.type === 'reset') return newDay()
  if (s.type === 'case') { const c = cases.find(c => c.id === s.id)!; return { ...newDay(), facts: { ...FACTS, ...c.facts }, pick: c.pick } }
  if (d.receipt) return d // A confirmed plan is final. Start again to test something else.
  switch (s.type) {
    case 'pick': return s.route === d.pick ? d : { ...d, pick: s.route, yes: [], cleared: d.yes.length > 0 }
    // Any changed fact is a new question, so old answers stop counting.
    case 'set': return { ...d, facts: { ...d.facts, ...s.facts }, pick: s.pick ?? d.pick, yes: [], refused: [], cleared: d.yes.length + d.refused.length > 0 }
    case 'answer': {
      if (nextAsk(d) !== s.who) return d
      if (s.yes) return { ...d, yes: [...d.yes, s.who], cleared: false }
      return s.who === 'Mina' ? { ...d, yes: [], refused: [...d.refused, d.pick!], cleared: false }
        : { ...d, yes: [], facts: { ...d.facts, declines: [...d.facts.declines, s.who] }, cleared: true }
    }
    case 'confirm': {
      const o = chosen(d)
      if (!o?.visit || nextAsk(d)) return d
      return { ...d, receipt: { id: `SD-0107-${o.id === 'paid' ? 'B' : 'A'}`, route: o.id, fare: o.fare, visit: o.visit, people: o.people } }
    }
  }
}
