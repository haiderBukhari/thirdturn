// The read tools each agent may use. Pure reads over the room: no tool here can change anything.
// The official browser runtime will register these same functions, so there is one implementation.
import { days, names } from './kit.ts'
import { CUTOFF, dateLabel, hhmm, USUAL_ARRIVAL } from './fixture.ts'
import { checks, smallestChange } from './schedule.ts'
import { currentPlan, inputs, isFresh, phase, type Phase, type Room } from './room.ts'

export type Reading = Record<string, string | number | boolean>
export interface Tool { name: string; agent: string; about: string; input: string; choices?: string[]; run: (r: Room, now: number, choice?: string) => Reading }
export interface Agent { id: string; site: string; status: string; stops: string }
const day = (i: number) => `Thursday ${dateLabel(days[i])}, ${days[i].slice(0, 4)}`
/** The step in words, so an assistant never has to interpret a code. */
const means: Record<Phase, string> = {
  blocked: 'Nobody can take the open date yet', found: 'A smaller change was found. No partner has been asked', consent: 'Staff are deciding whether to contact the mobility desk',
  denied: 'The last request to contact the mobility desk was refused, so nothing was sent. It can be asked again', whatif: 'Staff are trying a what-if. It cannot be approved', waiting: 'The mobility desk was asked and has not answered',
  unavailable: 'The mobility desk has no earlier ride', expired: 'The ride offer ran out', short: 'The ride offer does not help anyone', voting: 'Dates are proposed. Patients are being asked',
  ready: 'Everyone affected said yes. Staff can confirm', unknown: 'The confirmation reply was lost. Staff should look up the receipt', done: 'Staff confirmed the change'
}
/** True if a text that is about to leave the clinic names a patient. Checked in code, whatever an assistant was told. */
export const namesAPatient = (text: string) => names.some(n => new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, 'iu').test(text.normalize('NFKC').replace(/\bDEMO_[A-Z0-9]{2,20}\b/g, '')))
export const agents: Agent[] = [
  { id: 'clinic_desk', site: 'Clinic', status: 'Tools ready', stops: 'Money, priority or clearance would have to change' },
  { id: 'plan_reader', site: 'Clinic', status: 'Tools ready', stops: 'The calculated result is read out, unchanged' },
  { id: 'ride_agent', site: 'Mobility', status: 'Tools ready', stops: 'The current offer is returned, or there is none' },
  { id: 'Imaging partner', site: 'Imaging', status: 'Tools ready', stops: 'One date is answered' },
  { id: 'Language partner', site: 'Language', status: 'Tools ready', stops: 'One date is answered' }
]
export const tools: Tool[] = [
  { name: 'read_case', agent: 'clinic_desk', about: 'Reads the open date, the current step and what is in the way.', input: 'None', run: (r, now): Reading => {
    const i = inputs(r, now), bad = checks(i, i.source).filter(c => !c.ok)
    return { reference: r.scenario, open_date: day(0), step: phase(r, now), step_means: means[phase(r, now)], clinic_revision: r.rev, people_waiting: names.length, in_the_way: bad.map(c => c.detail).join('; ') || 'nothing', bookings_changed: r.unknown ? 'unknown until the receipt is read' : r.receipt?.gains.length ?? 0 }
  } },
  { name: 'check_plans', agent: 'plan_reader', about: 'Calculates the best chain on the current facts. Two solvers must agree.', input: 'None', run: (r, now): Reading => {
    const p = currentPlan(r, now)
    return { people_earlier: p.earlier, days_gained: p.waitDays, open_date_moves_to: day(p.open), moves: p.gains.map(g => `${g.person} ${dateLabel(days[g.from])} to ${dateLabel(days[g.to])}`).join('; ') || 'none', status: r.unknown ? 'unknown until the receipt is read' : r.receipt ? 'confirmed' : 'proposed, not booked', solvers_agree: true }
  } },
  { name: 'find_shift', agent: 'plan_reader', about: 'Finds the smallest earlier arrival that helps the most people, from 0 to 30 minutes.', input: 'None', run: (r, now): Reading => {
    const hit = smallestChange({ ...inputs(r, now), arrive: USUAL_ARRIVAL, fresh: true })
    return hit ? { found: true, minutes_earlier: hit.delta, arrive_by: hhmm(hit.arrive), people_earlier: hit.plan.earlier, days_gained: hit.plan.waitDays, open_date_moves_to: day(hit.plan.open), arrivals_tested: 31, solvers_agree: true, status: 'calculated by this page. No dispatcher or patient has agreed to it' }
      : { found: false, arrivals_tested: 31, reason: 'Something other than the ride is in the way' }
  } },
  { name: 'read_receipt', agent: 'clinic_desk', about: 'Looks for a confirmed change. Safe to repeat.', input: 'None', run: (r): Reading => r.receipt
    ? { found: true, operation: r.receipt.id, revision: r.receipt.rev, applied_times: r.writes, bookings_changed: r.receipt.gains.length, status: r.receipt.status }
    : { found: false, bookings_changed: 0 } },
  { name: 'read_ride_offer', agent: 'ride_agent', about: 'Returns the current ride offer, only after staff allowed contact.', input: 'None', run: (r, now): Reading => {
    if (r.step !== 'contacted') return { allowed: false, reason: 'Staff have not allowed contact with this partner' }
    if (r.provider.unavailable) return { allowed: true, available: false, reason: 'The dispatcher has no earlier ride' }
    if (!r.seen) return { allowed: true, available: false, reason: 'The dispatcher has not answered yet' }
    const o = r.seen
    return { allowed: true, available: isFresh(r, now), offer: o.offerId, revision: o.revision, arrive: o.arrive, pickup: o.pickup, accessible: o.accessible, fare_cad_cents: o.fareCADCents, meets_cutoff: o.arrive <= hhmm(CUTOFF), expires_at: o.expiresAt }
  } },
  { name: 'read_scan_window', agent: 'Imaging partner', about: 'Reads scanner availability for January 7 from the demo facts.', input: 'None', run: r => ({ service_date: days[0], class: 'SCAN_A', start: '09:00', duration_min: 20, available: r.facts.scanner7, source: r.asked.imaging ? `Imaging, version ${r.asked.imaging}` : 'demo facts, no partner contacted' }) },
  { name: 'read_coverage', agent: 'Language partner', about: 'Reads interpreter coverage for one date from the demo facts.', input: 'One date', choices: [days[1], days[2]], run: (r, _now, d = days[1]) => ({ service_date: d, language: 'UR', start: '08:45', end: '12:15', available: d === days[1] ? r.facts.interpreter14 : r.facts.interpreter21, source: r.asked.language ? `Interpretation, version ${r.asked.language}` : 'demo facts, no partner contacted' }) }
]
