import { days, edgesFor, names, planChain, smallestShift, solve, type EdgeInput, type Person, type Solution } from './kit.ts'
import { CUTOFF, DAY_OFFSETS, hhmm, type Facts } from './fixture.ts'

/** A patient's correction. That one date leaves the plan at once. Only travel and support can be put right by staff. */
export type Topic = 'date' | 'travel' | 'support'
export interface Hold { who: Person; to: number; what: Topic }
export interface Inputs { arrive: number; fresh: boolean; declines: Person[]; facts: Facts; holds?: Hold[]; /** The scan is on the second scanner. */ backup?: boolean }
export interface Plan extends Solution { gains: { person: Person; from: number; to: number; days: number }[] }

const edgeInput = ({ arrive, fresh, declines, facts }: Inputs): EdgeInput => ({
  arrive, current: fresh, finish: facts.finish, pickup: facts.pickup, eligible: facts.clearance, imaging7: facts.scanner7,
  interpreter14: facts.interpreter14, interpreter21: facts.interpreter21, declines
})
/** Permitted earlier dates per person. An interrupted original leaves the optional chain entirely. */
export function edges(i: Inputs): number[][] {
  const row = edgesFor(edgeInput(i)).map((r, p) => r.filter(d => !i.holds?.some(h => h.who === names[p] && h.to === d)))
  const hit = i.facts.interrupted ? names.indexOf(i.facts.interrupted) : -1
  return hit < 0 ? row : row.map((r, p) => (p === hit ? [] : r.filter(d => d !== hit + 1)))
}
/** The cascade solver chooses. Open Slots must independently agree or nothing is shown. */
export function planFrom(allowed: number[][]): Plan {
  const s = solve(allowed)
  const check = planChain({ days: DAY_OFFSETS, earlier: allowed })
  const route = s.route.map(h => `${days.indexOf(h.from)}>${days.indexOf(h.to)}`).join()
  if (check.count !== s.earlier || check.daysEarlier !== s.waitDays || check.open !== s.open ||
    check.moves.map(m => `${m.from}>${m.to}`).join() !== route) throw new Error('SOLVERS_DISAGREE')
  return { ...s, gains: s.route.map(h => {
    const from = days.indexOf(h.from), to = days.indexOf(h.to)
    return { person: h.person, from, to, days: 7 * (from - to) }
  }) }
}
export const plan = (i: Inputs) => planFrom(edges(i))

/** People who could move at each arrival from `from` back through 30 minutes. */
export function sweep(i: Inputs, from = 540) {
  return Array.from({ length: 31 }, (_, delta) => ({ delta, arrive: from - delta, people: plan({ ...i, arrive: from - delta, fresh: true }).earlier }))
}
/** Smallest improvement that reaches the most people this one change can reach. */
export function smallestChange(i: Inputs, from = 540) {
  const rows = sweep(i, from)
  const target = Math.max(...rows.map(r => r.people))
  if (!target) return null
  const hit = rows.find(r => r.people === target)!
  if (!i.facts.interrupted && !i.holds?.length) { // The supplied kit knows neither of these.
    const kit = smallestShift({ ...edgeInput(i), arrive: from, current: true }, target)
    if (kit?.delta !== hit.delta) throw new Error('SOLVERS_DISAGREE')
  }
  return { delta: hit.delta, arrive: hit.arrive, plan: plan({ ...i, arrive: hit.arrive, fresh: true }) }
}

export interface Check { id: string; label: string; detail: string; ok: boolean }
export function checks({ arrive, fresh, facts, backup }: Inputs, source: 'usual' | 'offer' | 'whatif'): Check[] {
  const late = arrive - CUTOFF
  const ready = facts.finish + 15
  return [
    { id: 'clear', label: 'Staff clearance', ok: facts.clearance, detail: facts.clearance ? 'Mina is cleared for this date' : 'Clearance removed by staff' },
    { id: 'scan', label: 'Scan at 09:00', ok: facts.scanner7, detail: facts.scanner7 ? backup ? 'Backup scanner, same time' : 'Scanner free, 20 minutes' : 'Scanner offline on January 7' },
    { id: 'ride', label: 'Arrival by 08:50', ok: late <= 0 && fresh,
      detail: !fresh ? 'The offer has expired' : late > 0
        ? `${source === 'usual' ? 'Usual shuttle' : source === 'offer' ? 'Offered ride' : 'What-if ride'} arrives ${hhmm(arrive)}, ${late} min late`
        : `Arrives ${hhmm(arrive)}${late === 0 ? ', just in time' : ''}` },
    { id: 'visit', label: 'Specialist at 11:00', ok: true, detail: 'Results ready 09:50, check-in closes 10:50' },
    { id: 'home', label: 'Ride home', ok: facts.pickup >= ready, detail: facts.pickup >= ready
      ? `Ready ${hhmm(ready)}, pickup ${hhmm(facts.pickup)}, CAD 0` : `Ready ${hhmm(ready)}, after the ${hhmm(facts.pickup)} pickup` }
  ]
}
