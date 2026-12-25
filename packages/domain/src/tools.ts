// The read tools each agent may use. Pure reads over the room: no tool here can change anything.
// The official browser runtime will register these same functions, so there is one implementation.
import { days, names } from './kit.ts'
import { CUTOFF, dateLabel, hhmm, USUAL_ARRIVAL } from './fixture.ts'
import { checks, smallestChange } from './schedule.ts'
import { affected, currentPlan, inputs, isFresh, partnerName, phase, recovery, type Phase, type Room } from './room.ts'

export type Reading = Record<string, string | number | boolean>
export interface Tool { name: string; agent: string; about: string; input: string; choices?: string[]; run: (r: Room, now: number, choice?: string) => Reading }
export interface Agent { id: string; site: string; status: string; stops: string }
const day = (i: number) => `Thursday ${dateLabel(days[i])}, ${days[i].slice(0, 4)}`
/** The step in words, so an assistant never has to interpret a code. */
const means: Record<Phase, string> = {
  blocked: 'Nobody can take the open date yet', found: 'A smaller change was found. No partner has been asked', consent: 'Staff are deciding whether to contact the mobility desk',
  denied: 'The last request to contact the mobility desk was refused, so nothing was sent. It can be asked again', whatif: 'Staff are trying a what-if. It cannot be approved', waiting: 'The mobility desk was asked and has not answered',
  unavailable: 'The mobility desk has no earlier ride', expired: 'The ride offer ran out', short: 'The ride offer does not help anyone', voting: 'Dates are proposed. Patients are being asked',
  disrupted: 'The change is confirmed, but a partner has since cancelled something it relies on. The dates still stand and staff must act',
  ready: 'Everyone affected said yes. Staff can confirm', unknown: 'The confirmation reply was lost. Staff should look up the receipt', done: 'Staff confirmed the change'
}
/** What a person should press now, in the page's own button names, so an assistant can point at it. */
const nextStep = (r: Room, now: number): string => {
  const person = currentPlan(r, now).route.find(h => !r.votes.includes(h.person))?.person, desk = 'Press "Open the dispatcher’s desk in a new tab", choose "Offer 08:50" there, then come back. The answer appears on this page by itself'
  const hold = r.holds?.find(h => h.who === 'Mina' && h.to === 0)
  const lost = r.bookings?.find(b => b.state === 'lost'), scan = recovery(r, now) && !r.backup ? 'The January 7 scanner is offline. Press "Ask about the backup", which asks imaging whether its second scanner is free' : r.backup?.state === 'offered' ? 'Press "Use the backup scanner", or keep every booking as it is' : ''
  return { disrupted: lost?.again ? 'Press "Reserve the new reply"' : `Ask the ${partnerName[lost?.partner ?? 'mobility'].toLowerCase()} for another answer at its own desk, or press "Arranged another way"`, blocked: 'Press "Find the smallest change"', found: 'Press "Review the request"', consent: 'Read the request, then press "Allow contact" or "Don’t contact"', denied: 'Press "Review the request again" if you want to ask after all',
    whatif: 'Press "Clear the what-if"', waiting: desk, unavailable: desk, short: scan ? scan : r.declines.includes('Mina') ? 'Mina said no, so this opening ends here. Press "Start over" to try another way' : hold ? hold.what === 'date' ? 'January 7 does not work for Mina, so this opening ends here. Press "Start over" to try another way' : `Mina asked staff to check the ${hold.what} for January 7. When it is right, press "Mark as sorted"` : desk, expired: 'Press "Ask for a fresh offer"',
    voting: `Press "Open ${person}’s view" and answer as ${person}. Each person says yes or no for themselves`, ready: 'Press the "Confirm" button. Only staff can do this', unknown: 'Press "Look up the receipt"', done: 'Nothing is left to do. Press "Start over" to play it again' }[phase(r, now)]
}
/** What partners hold for a confirmed visit, and what they have cancelled since. */
const reserved = (r: Room) => r.bookings?.map(b => `${b.what}: ${b.state === 'reserved' ? `reserved, ${b.id}` : b.state === 'lost' ? `CANCELLED by the partner, so ${affected(b.partner)}’s visit needs staff` : 'arranged another way by staff'}`).join('; ') || 'nothing'
/** Whether anything is booked, said outright. A model once read the bare fields of a receipt as "nothing has been booked". */
const booked = (r: Room) => r.receipt
  ? `Yes. ${r.receipt.gains.length === 1 ? '1 visit was' : `${r.receipt.gains.length} visits were`} moved and booked: ${r.receipt.gains.map(g => `${g.person} from ${dateLabel(days[g.from])} to ${dateLabel(days[g.to])}`).join(', ')}`
  : 'No. No visit has been moved yet, and every current booking stays as it is'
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
    const i = inputs(r, now), late = i.arrive - CUTOFF, bad = checks(i, i.source).filter(c => !c.ok), plan = currentPlan(r, now)
    const hit = smallestChange({ ...i, arrive: USUAL_ARRIVAL, fresh: true })
    const moves = (p: typeof plan) => p.gains.map(g => `${g.person} from ${dateLabel(days[g.from])} to ${dateLabel(days[g.to])}`).join(', ')
    return { has_anything_been_booked: r.unknown ? 'Unknown until the receipt is read' : booked(r), next_step_for_the_visitor: nextStep(r, now).replace(/"([^"]+)"/g, '“$1”'),
      in_the_way: bad.map(c => c.id === 'ride' ? `Mina’s shuttle arrives at ${hhmm(i.arrive)}, but check-in closes at ${hhmm(CUTOFF)}, so Mina would be ${late} minutes too late for January 7` : c.detail).join('; ') || 'nothing',
      ...(r.receipt ? { smallest_fix: 'none needed, the change is confirmed', reserved_with_partners: reserved(r) }
        : plan.earlier ? { smallest_fix: `already found: the shuttle now arrives at ${hhmm(i.arrive)}, in time for the ${hhmm(CUTOFF)} check-in`, proposed_moves: moves(plan), said_yes: r.votes.join(', ') || 'nobody yet', said_no: r.declines.join(', ') || 'nobody' }
        : { smallest_fix: hit ? `The shuttle arrives ${hit.delta} minutes earlier, by ${hhmm(hit.arrive)}. Then ${hit.plan.earlier} people could come sooner, ${hit.plan.waitDays} days in total: ${moves(hit.plan)}` : 'No earlier shuttle would help, because something else is in the way' }),
      ...(r.voided.length && !r.receipt ? { earlier_yes_no_longer_counts: `${r.voided.join(', ')}. A yes covers one exact plan. The plan changed after it, so ${r.voided.length === 1 ? 'this person is' : 'they are'} asked again` } : {}),
      ...(r.holds?.length && !r.receipt ? { corrected_by_patients: r.holds.map(h => `${h.who}: ${h.what === 'date' ? `cannot come on ${dateLabel(days[h.to])}` : `${h.what} for ${dateLabel(days[h.to])} needs a staff check`}`).join('; ') } : {}),
      ...(r.backup && !r.receipt ? { backup_scanner: r.backup.state === 'none' ? 'not free' : `${r.backup.state === 'used' ? 'chosen' : 'free, not chosen yet'}, CAD ${r.backup.feeCents / 100} paid by the clinic` } : {}),
      reference: r.scenario, open_date: day(0), step: phase(r, now), step_means: means[phase(r, now)], clinic_revision: r.rev, people_waiting: names.length, bookings_changed: r.unknown ? 'unknown until the receipt is read' : r.receipt?.gains.length ?? 0 }
  } },
  { name: 'check_plans', agent: 'plan_reader', about: 'Calculates the best chain on the current facts. Two solvers must agree.', input: 'None', run: (r, now): Reading => {
    const p = currentPlan(r, now)
    return { people_earlier: p.earlier, days_gained: p.waitDays, date_left_free_afterwards: day(p.open), moves: p.gains.map(g => `${g.person} ${dateLabel(days[g.from])} to ${dateLabel(days[g.to])}`).join('; ') || 'none', status: r.unknown ? 'unknown until the receipt is read' : r.receipt ? 'confirmed' : 'proposed, not booked', solvers_agree: true,
      ...(p.earlier || r.receipt ? {} : { note: 'This is with today’s ride. An earlier shuttle can still help: see find_shift' }) }
  } },
  { name: 'find_shift', agent: 'plan_reader', about: 'Finds the smallest earlier arrival that helps the most people, from 0 to 30 minutes.', input: 'None', run: (r, now): Reading => {
    const hit = smallestChange({ ...inputs(r, now), arrive: USUAL_ARRIVAL, fresh: true })
    return hit ? { found: true, minutes_earlier: hit.delta, arrive_by: hhmm(hit.arrive), people_earlier: hit.plan.earlier, days_gained: hit.plan.waitDays, moves: hit.plan.gains.map(g => `${g.person} ${dateLabel(days[g.from])} to ${dateLabel(days[g.to])}`).join('; '), date_left_free_afterwards: day(hit.plan.open), arrivals_tested: 31, solvers_agree: true, status: 'calculated by this page. No dispatcher or patient has agreed to it' }
      : { found: false, arrivals_tested: 31, reason: 'Something other than the ride is in the way' }
  } },
  { name: 'read_receipt', agent: 'clinic_desk', about: 'Looks for a confirmed change. Safe to repeat.', input: 'None', run: (r): Reading => r.receipt
    ? { has_anything_been_booked: booked(r), found: true, operation: r.receipt.id, revision: r.receipt.rev, applied_times: r.writes, bookings_changed: r.receipt.gains.length, status: r.receipt.status, reserved_with_partners: reserved(r) }
    : { has_anything_been_booked: booked(r), found: false, bookings_changed: 0 } },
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
