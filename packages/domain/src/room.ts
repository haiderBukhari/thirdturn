// One synthetic room. Pure functions: act(room, action, now) returns the next room or throws a RoomError.
// Extends engine/rehearsal.mjs with consent, provider-owned offers, service facts and lost replies.
import { days, names, type Person } from './kit.ts'
import { CLOCK_START, CUTOFF, FACTS, USUAL_ARRIVAL, dateLabel, hhmm, makeQuote, people, toMin, type Facts, type RideQuote } from './fixture.ts'
import { plan, smallestChange, type Hold, type Inputs, type Plan, type Topic } from './schedule.ts'

export interface Entry { n: number; at: number; source: string; what: string; consent: string; rev: number; reason: string; result: string; bad?: boolean }
export interface Receipt { id: string; rev: number; at: number; slots: number[]; open: number; gains: Plan['gains']; status: 'SIMULATED_CLINIC_CHANGE' }
export type Partner = 'mobility' | 'imaging' | 'language'
export const partnerName: Record<Partner, string> = { mobility: 'Mobility desk', imaging: 'Imaging', language: 'Interpretation' }
export interface Room {
  /** True when partners are separate sites and this room lives on the clinic server. */
  live: boolean
  /** Public reference sent to partners instead of anything about a person. */
  scenario: string
  /** Partners staff allowed in this room, with the last source revision the clinic has read. */
  asked: Partial<Record<Partner, number>>
  rev: number
  step: 'blocked' | 'found' | 'consent' | 'denied' | 'contacted'
  facts: Facts
  whatIf: { arrive: number; fresh: boolean } | null
  /** Owned by the mobility desk. The clinic never writes here and reads it only after consent. */
  provider: { asked: boolean; rev: number; offer: RideQuote | null; unavailable: boolean }
  /** The clinic's own copy of the last offer it was allowed to read. */
  seen: RideQuote | null
  contacts: number
  declines: Person[]; votes: Person[]; voided: Person[]
  /** Dates a patient corrected. Rooms saved before this existed have none. */
  holds?: Hold[]
  before: Plan['gains'] | null
  expiredNoted: boolean
  loseReply: boolean
  unknown: string | null
  receipt: Receipt | null
  writes: number
  log: Entry[]
}
export type Action =
  | { type: 'find' } | { type: 'review' } | { type: 'deny' } | { type: 'allow' }
  | { type: 'offer'; arrive: number } | { type: 'unavailable' }
  | { type: 'accept' | 'decline'; who: Person; rev: number }
  | { type: 'correct'; who: Person; what: Topic; rev: number } | { type: 'settle'; who: Person; to: number }
  /** Live only. A quote the clinic server verified at its source. Older revisions are ignored. */
  | { type: 'quote'; revision: number; quote: RideQuote | null }
  | { type: 'askPartner'; partner: Partner; allow: boolean; by?: 'assistant' }
  | { type: 'partnerFacts'; partner: Partner; revision: number; patch: Partial<Facts> }
  | { type: 'facts'; patch: Partial<Facts> } | { type: 'refusal'; who: Person; on: boolean }
  | { type: 'whatIf'; arrive: number | null; fresh?: boolean }
  | { type: 'expire' } | { type: 'tick' } | { type: 'loseReply'; on: boolean }
  | { type: 'confirm'; id: string; rev: number; staff: boolean } | { type: 'lookup' }
export class RoomError extends Error {}

export const newRoom = (now = CLOCK_START, live = false, scenario = 'DEMO_A7'): Room => ({
  live, scenario, asked: {}, rev: 1, step: 'blocked', facts: { ...FACTS }, whatIf: null, provider: { asked: false, rev: 0, offer: null, unavailable: false },
  seen: null, contacts: 0, declines: [], votes: [], voided: [], before: null, expiredNoted: false, loseReply: false,
  unknown: null, receipt: null, writes: 0,
  log: [{ n: 1, at: now, source: 'Clinic desk', what: 'Opened the January 7 cancellation', consent: 'Not needed', rev: 1, reason: 'A patient cancelled', result: 'Nobody can use the date yet' }]
})

/** Once committed, the offer is judged at the moment of the commit. A later expiry cannot undo it. */
export const isFresh = (r: Room, now: number) => !!r.seen && (r.receipt?.at ?? now) < Date.parse(r.seen.expiresAt)
export function inputs(r: Room, now: number): Inputs & { source: 'usual' | 'offer' | 'whatif' } {
  const base = { declines: r.declines, facts: r.facts, holds: r.holds }
  if (r.whatIf) return { ...base, arrive: r.whatIf.arrive, fresh: r.whatIf.fresh, source: 'whatif' }
  if (r.seen) return { ...base, arrive: toMin(r.seen.arrive), fresh: isFresh(r, now), source: 'offer' }
  return { ...base, arrive: USUAL_ARRIVAL, fresh: true, source: 'usual' }
}
export const currentPlan = (r: Room, now: number) => plan(inputs(r, now))
/** Only a fresh, provider-verified offer may be put to patients. */
export const votable = (r: Room, now: number) => !r.receipt && !r.unknown && !r.whatIf && isFresh(r, now) && currentPlan(r, now).earlier > 0
export const allAgreed = (r: Room, now: number) => votable(r, now) && currentPlan(r, now).route.every(h => r.votes.includes(h.person))

export type Phase = 'blocked' | 'found' | 'consent' | 'denied' | 'waiting' | 'unavailable' | 'short' | 'expired' | 'voting' | 'ready' | 'whatif' | 'unknown' | 'done'
export function phase(r: Room, now: number): Phase {
  if (r.receipt && !r.unknown) return 'done'
  if (r.unknown) return 'unknown'
  if (r.step === 'consent') return 'consent'
  if (r.whatIf) return 'whatif'
  if (r.step === 'denied') return 'denied'
  if (r.step === 'contacted') {
    if (r.provider.unavailable) return 'unavailable'
    if (!r.seen) return 'waiting'
    if (!isFresh(r, now)) return 'expired'
    if (!currentPlan(r, now).earlier) return 'short'
    return allAgreed(r, now) ? 'ready' : 'voting'
  }
  return r.step
}

const say = (r: Room, now: number, e: Omit<Entry, 'n' | 'at' | 'rev'>): Room =>
  ({ ...r, log: [...r.log, { ...e, n: r.log.length + 1, at: now, rev: r.rev }] })
/** Any material change: new revision, every earlier answer is void. */
const bump = (r: Room): Room => ({ ...r, rev: r.rev + 1, votes: [], voided: [...new Set([...r.voided, ...r.votes])] })
const summary = (r: Room, now: number) => {
  const p = currentPlan(r, now)
  return p.earlier ? `${p.earlier} could move earlier, ${p.waitDays} days in total` : 'Nobody can move earlier. Bookings unchanged'
}
const voidNote = (r: Room) => (r.votes.length ? `. ${r.votes.length} earlier answer${r.votes.length > 1 ? 's' : ''} no longer count${r.votes.length > 1 ? '' : 's'}` : '')
const factText = (p: Partial<Facts>) => Object.entries(p).map(([k, v]) => ({
  scanner7: v ? 'January 7 scanner back online' : 'January 7 scanner offline',
  clearance: v ? 'Staff clearance restored' : 'Staff clearance removed',
  interpreter14: v ? 'Interpreter available January 14' : 'No interpreter on January 14',
  interpreter21: v ? 'Interpreter available January 21' : 'No interpreter on January 21',
  finish: `Expected finish set to ${hhmm(Number(v))}`, pickup: `Ride home set to ${hhmm(Number(v))}`,
  interrupted: v ? `${v}'s existing booking interrupted, sent to staff review` : 'Interrupted booking restored'
} as Record<string, string>)[k]).join('. ')

export function act(r: Room, a: Action, now: number): Room {
  // A committed room is closed. Only reading the receipt or repeating the same operation is allowed.
  if (r.receipt && a.type !== 'confirm' && a.type !== 'lookup' && a.type !== 'tick') throw new RoomError('ROOM_DONE')
  switch (a.type) {
    case 'find': {
      const hit = smallestChange({ ...inputs(r, now), arrive: USUAL_ARRIVAL, fresh: true })
      return say({ ...r, step: 'found' }, now, { source: 'Clinic desk', what: 'Tested arrivals 0 to 30 minutes earlier', consent: 'Not needed, calculated locally', reason: 'Look for the smallest useful request',
        result: hit ? `${hit.delta} minutes is the smallest change. Up to ${hit.plan.earlier} could move` : 'No arrival change within 30 minutes helps' })
    }
    case 'review':
      if (!smallestChange({ ...inputs(r, now), arrive: USUAL_ARRIVAL, fresh: true })) throw new RoomError('NOTHING_TO_ASK')
      return { ...r, step: 'consent', whatIf: null }
    case 'deny':
      if (r.step !== 'consent') throw new RoomError('NO_REQUEST')
      return say({ ...r, step: 'denied' }, now, { source: 'You, as staff', what: 'Declined provider contact', consent: 'Refused', reason: 'Permission is asked before every new contact', result: `Nothing sent. ${r.contacts} provider contacts so far` })
    case 'allow': {
      if (r.step !== 'consent') throw new RoomError('NO_REQUEST')
      const n = { ...r, asked: { ...r.asked, mobility: r.provider.rev }, step: 'contacted' as const, contacts: r.contacts + 1, seen: null, expiredNoted: false, provider: { ...r.provider, asked: true, offer: null, unavailable: false } }
      return say(n, now, { source: 'Clinic desk to mobility desk', what: `Sent one ride request, ${r.scenario}`, consent: 'Allowed for this request and its replies', reason: 'Arrival by 08:50, return from 12:15, CAD 0', result: r.live ? 'Waiting for the dispatcher' : 'Waiting for the dispatcher (simulated)' })
    }
    case 'quote': {
      if (!r.live) throw new RoomError('BAD_INPUT')
      if (!r.provider.asked || r.step !== 'contacted') throw new RoomError('NO_REQUEST')
      if (a.revision <= r.provider.rev) return r // Duplicate or out-of-order notice.
      const late = a.quote ? toMin(a.quote.arrive) - CUTOFF : 0
      const n = bump({ ...r, asked: { ...r.asked, mobility: a.revision }, provider: { asked: true, rev: a.revision, offer: a.quote, unavailable: !a.quote }, seen: a.quote,
        facts: a.quote ? { ...r.facts, pickup: toMin(a.quote.pickup) } : r.facts, whatIf: null, expiredNoted: false, before: null })
      return say(n, now, { source: 'Clinic desk', what: a.quote ? `Read offer ${a.quote.offerId}, version ${a.revision}, and checked it at the source` : 'Read the reply: no earlier ride', consent: 'Covered by the allowed request',
        reason: !a.quote ? 'Dispatcher replied' : late > 0 ? `${late} minute${late > 1 ? 's' : ''} after the 08:50 cutoff` : 'Meets the 08:50 cutoff', result: summary(n, now) + voidNote(r), bad: !a.quote || late > 0 })
    }
    case 'askPartner': {
      const who = a.by ? 'Assistant' : 'You, as staff', name = partnerName[a.partner]
      const first = a.allow && !a.by && r.asked[a.partner] === undefined
      return say({ ...r, asked: first ? { ...r.asked, [a.partner]: 0 } : r.asked, contacts: r.contacts + Number(a.allow) }, now,
        { source: who, what: a.allow ? `Contacted ${name}` : `Declined contact with ${name}`, consent: a.allow ? 'Allowed by you' : 'Refused', reason: 'Permission is asked before every new contact', result: a.allow ? 'One public fact requested, no names' : `Nothing sent. ${r.contacts} provider contacts so far` })
    }
    case 'partnerFacts': {
      const last = r.asked[a.partner]
      if (last === undefined) throw new RoomError('NO_REQUEST')
      if (a.revision <= last) return r
      const changed = Object.entries(a.patch).some(([k, v]) => r.facts[k as keyof Facts] !== v)
      const m = { ...r, asked: { ...r.asked, [a.partner]: a.revision }, facts: { ...r.facts, ...a.patch } }
      const n = changed ? bump({ ...m, before: null }) : m
      return say(n, now, { source: 'Clinic desk', what: `Read ${partnerName[a.partner]}, version ${a.revision}, and checked it at the source`, consent: 'Covered by the allowed request', reason: factText(a.patch), result: changed ? summary(n, now) + voidNote(r) : 'Same as before. Proposal unchanged', bad: !Object.values(a.patch).every(Boolean) })
    }
    case 'offer': {
      if (!r.provider.asked || r.step !== 'contacted') throw new RoomError('NO_REQUEST')
      if (!Number.isInteger(a.arrive) || a.arrive < 510 || a.arrive > 540) throw new RoomError('BAD_INPUT')
      const note = voidNote(r), rev = r.provider.rev + 1
      const offer = makeQuote(rev, a.arrive, r.facts.pickup, now)
      let n = say(r, now, { source: 'Mobility desk (simulated)', what: `Published offer Q7, version ${rev}`, consent: 'Dispatcher action', reason: 'Dispatcher replied', result: `Arrive ${offer.arrive}, pickup ${offer.pickup}, CAD 0` })
      // The clinic re-reads the provider's record under the consent already given for this request.
      n = bump({ ...n, provider: { ...r.provider, rev, offer, unavailable: false }, seen: offer, whatIf: null, expiredNoted: false, before: null })
      const late = a.arrive - 530
      return say(n, now, { source: 'Clinic desk', what: `Read offer Q7, version ${rev}, and checked it`, consent: 'Covered by the allowed request', reason: late > 0 ? `${late} minute${late > 1 ? 's' : ''} after the 08:50 cutoff` : 'Meets the 08:50 cutoff', result: summary(n, now) + note, bad: late > 0 })
    }
    case 'unavailable': {
      if (!r.provider.asked || r.step !== 'contacted') throw new RoomError('NO_REQUEST')
      const n = bump({ ...r, provider: { ...r.provider, rev: r.provider.rev + 1, offer: null, unavailable: true }, seen: null, whatIf: null, before: null })
      return say(n, now, { source: 'Mobility desk (simulated)', what: 'No earlier ride available', consent: 'Dispatcher action', reason: 'Dispatcher replied', result: 'Current bookings unchanged' + voidNote(r), bad: true })
    }
    case 'accept': case 'decline': {
      if (a.rev !== r.rev) throw new RoomError('CONFLICT')
      if (!votable(r, now)) throw new RoomError(r.seen && !isFresh(r, now) ? 'EXPIRED' : 'NO_PROPOSAL')
      const p = currentPlan(r, now), mine = p.gains.find(g => g.person === a.who)
      if (!mine) throw new RoomError('NOT_AFFECTED')
      if (a.type === 'accept') {
        if (r.votes.includes(a.who)) return r
        const n = { ...r, votes: [...r.votes, a.who], voided: r.voided.filter(x => x !== a.who) }
        return say(n, now, { source: `${a.who}, private view`, what: `Accepted ${dateLabel(days[mine.to])}`, consent: `Given for revision ${r.rev} only`, reason: 'Their own choice', result: `${n.votes.length} of ${p.earlier} answers in. Nothing booked yet` })
      }
      const n = bump({ ...r, before: p.gains, declines: [...r.declines, a.who], votes: r.votes.filter(x => x !== a.who), voided: r.voided.filter(x => x !== a.who) })
      return say(n, now, { source: `${a.who}, private view`, what: `Kept ${dateLabel(days[mine.from])}`, consent: 'Refused, and will not be asked again', reason: 'No reason requested', result: `Recalculated from original bookings. ${summary(n, now)}` + voidNote({ ...r, votes: r.votes.filter(x => x !== a.who) }) })
    }
    case 'correct': {
      if (a.rev !== r.rev) throw new RoomError('CONFLICT')
      if (!votable(r, now)) throw new RoomError(r.seen && !isFresh(r, now) ? 'EXPIRED' : 'NO_PROPOSAL')
      const mine = currentPlan(r, now).gains.find(g => g.person === a.who)
      if (!mine) throw new RoomError('NOT_AFFECTED')
      if (a.what === 'support' && people[a.who].support === 'None needed') throw new RoomError('BAD_INPUT')
      const others = { ...r, votes: r.votes.filter(x => x !== a.who) }
      const n = bump({ ...others, before: null, voided: r.voided.filter(x => x !== a.who), holds: [...(r.holds ?? []), { who: a.who, to: mine.to, what: a.what }] })
      return say(n, now, { source: `${a.who}, private view`, what: a.what === 'date' ? `Cannot come on ${dateLabel(days[mine.to])}` : `Asked staff to check the ${a.what} for ${dateLabel(days[mine.to])}`, consent: 'Not given for this date', reason: 'Corrected by the patient. No details requested',
        result: `Recalculated from original bookings. ${summary(n, now)}` + voidNote(others) })
    }
    case 'settle': {
      const hold = r.holds?.find(h => h.who === a.who && h.to === a.to)
      if (!hold) throw new RoomError('BAD_INPUT')
      if (hold.what === 'date') throw new RoomError('FORBIDDEN') // The patient's own limit. Staff cannot lift it.
      const n = bump({ ...r, before: null, holds: r.holds!.filter(h => h !== hold) })
      return say(n, now, { source: 'You, as staff', what: `Marked ${a.who}’s ${hold.what} for ${dateLabel(days[a.to])} as sorted`, consent: `${a.who} is asked again`, reason: 'Checked outside this demo', result: summary(n, now) + voidNote(r) })
    }
    case 'facts': {
      const n = bump({ ...r, facts: { ...r.facts, ...a.patch }, before: null })
      return say(n, now, { source: 'Conditions panel', what: factText(a.patch), consent: 'Simulation control', reason: 'A condition changed', result: summary(n, now) + voidNote(r), bad: !Object.values(a.patch).every(Boolean) && !('interrupted' in a.patch) })
    }
    case 'refusal': {
      if (r.declines.includes(a.who) === a.on) return r
      const n = bump({ ...r, before: null, declines: a.on ? [...r.declines, a.who] : r.declines.filter(x => x !== a.who) })
      return say(n, now, { source: 'Conditions panel', what: `${a.who} ${a.on ? 'refuses' : 'is open to'} an earlier date`, consent: 'Simulation control', reason: 'A condition changed', result: summary(n, now) + voidNote(r) })
    }
    case 'whatIf': {
      const next = { ...r, before: null, whatIf: a.arrive === null ? null : { arrive: a.arrive, fresh: a.fresh ?? true } }
      // Dragging the slider is one experiment, so it stays one revision and one log line.
      const dragging = r.whatIf && a.arrive !== null && r.log.at(-1)?.reason === 'Hypothetical, cannot be approved'
      const n = dragging ? { ...next, log: r.log.slice(0, -1) } : bump(next)
      return say(n, now, { source: 'Conditions panel', what: a.arrive === null ? 'Cleared the what-if arrival' : `What if the ride arrived at ${hhmm(a.arrive)}${a.fresh === false ? ' on an expired offer' : ''}`, consent: 'No provider contacted', reason: 'Hypothetical, cannot be approved', result: summary(n, now) + voidNote(r) })
    }
    case 'expire':
      if (!r.seen) throw new RoomError('NO_OFFER')
      return act({ ...r, seen: { ...r.seen, expiresAt: new Date(now).toISOString() } }, { type: 'tick' }, now)
    case 'tick': {
      if (r.receipt || !r.seen || r.expiredNoted || isFresh(r, now)) return r
      const n = bump({ ...r, expiredNoted: true, before: null })
      return say(n, now, { source: 'Clinic desk', what: 'Offer Q7 expired', consent: 'Not needed', reason: 'Offers are only good until their expiry time', result: 'Changes blocked. Bookings unchanged' + voidNote(r), bad: true })
    }
    case 'loseReply': return { ...r, loseReply: a.on }
    case 'confirm': {
      if (!a.id || a.staff !== true) throw new RoomError('STAFF_REQUIRED')
      if (r.receipt) {
        if (r.receipt.id !== a.id) throw new RoomError('ROOM_DONE')
        if (r.receipt.rev !== a.rev) throw new RoomError('KEY_REUSED')
        return say(r, now, { source: 'You, as staff', what: 'Repeated the same confirmation', consent: 'Already recorded', reason: `Operation ${a.id} was applied before`, result: `Same receipt returned. Applied ${r.writes} time` })
      }
      if (a.rev !== r.rev) throw new RoomError('CONFLICT')
      if (r.seen && !isFresh(r, now)) throw new RoomError('EXPIRED')
      if (!allAgreed(r, now)) throw new RoomError('INCOMPLETE')
      const p = currentPlan(r, now)
      const receipt: Receipt = { id: a.id, rev: r.rev, at: now, slots: p.slots, open: p.open, gains: p.gains, status: 'SIMULATED_CLINIC_CHANGE' }
      const n = { ...r, receipt, writes: r.writes + 1, unknown: r.loseReply ? a.id : null }
      return say(n, now, { source: 'You, as staff', what: `Confirmed ${p.earlier} date change${p.earlier > 1 ? 's' : ''}`, consent: 'Every affected person agreed', reason: `Revision ${r.rev} re-checked before writing`,
        result: r.loseReply ? 'Reply lost. Outcome unknown until the receipt is read' : `Receipt ${a.id}, synthetic clinic change`, bad: r.loseReply })
    }
    case 'lookup':
      if (!r.receipt) throw new RoomError('NO_RECEIPT')
      return say({ ...r, unknown: null }, now, { source: 'You, as staff', what: `Looked up receipt ${r.receipt.id}`, consent: 'Not needed, read only', reason: r.unknown ? 'The first reply was lost' : 'Checking the record', result: `Found. Applied ${r.writes} time at revision ${r.receipt.rev}` })
  }
}
export const errorText: Record<string, string> = {
  CONFLICT: 'The proposal changed while this was open. Review the new one.', EXPIRED: 'The ride offer has expired. Nothing was changed.',
  INCOMPLETE: 'Not everyone has agreed yet. Nothing was changed.', ROOM_DONE: 'These changes are already confirmed. Reset the demo to start again.',
  NO_REQUEST: 'The clinic has not sent a request, so there is nothing to answer.', NOT_AFFECTED: 'This person has no change to answer.',
  NO_PROPOSAL: 'There is no verified proposal to answer right now.', NOTHING_TO_ASK: 'No arrival change would help, so there is nothing to ask.',
  STAFF_REQUIRED: 'Only staff can confirm.', NO_OFFER: 'There is no offer to expire yet.', NO_RECEIPT: 'No receipt found.', OLD_ROOM: 'This demo was reset in another tab. The page now shows the current one.', PROVIDER_OWNED: 'That fact belongs to a partner. Change it at the partner’s own desk.',
  UNREACHABLE: 'The partner did not answer. Nothing was changed. Try again.', UNVERIFIED: 'The partner’s own record does not match that reply, so it was not used.', NOT_USABLE: 'That offer breaks the request’s limits, so it was not used.',
  INVITE_GONE: 'That code did not work. Check it for typing mistakes. Codes work once and for two minutes, so you may need a new one from the clinic.',
  FORBIDDEN: 'This session cannot do that.', BAD_INPUT: 'That input is not valid.', TOO_MANY: 'Too many requests. Wait a moment and try again.', OFFLINE: 'The clinic server did not answer. Nothing more was sent.', KEY_REUSED: 'That operation ID belongs to another revision.'
}
export { names }
