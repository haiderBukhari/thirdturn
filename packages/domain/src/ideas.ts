// What-ifs and suggestions. Pure: they are worked out on a copy of the facts by the same two solvers as the plan, then forgotten.
// Nothing here is saved, sent, reserved or approved. A person decides whether an idea is worth asking about.
import { days, names, type Person } from './kit.ts'
import { CUTOFF, USUAL_ARRIVAL, cad, clockLabel, dateLabel, hhmm, people, toMin } from './fixture.ts'
import { checks, edges, plan, smallestChange, type Inputs, type Plan } from './schedule.ts'
import { currentPlan, inputs, isFresh, phase, recovery, type Room } from './room.ts'

/** One change to imagine. Everything left out stays as it is now. */
export interface Twist { arrive_at?: string; minutes_earlier?: number; says_no?: string[]; scanner_free?: boolean; interpreter_january_14?: boolean; interpreter_january_21?: boolean; last_visit_ends?: string }
export interface Trial { title: string; assumed: string; /** What to compare with: today for another ride time, or else the same ride without the change. */ before: Plan; beforeIs: string; after: Plan; why: string; /** An arrival the page's own what-if can show, when that would not cancel anybody's answer. */ show?: number }
const clock = (t: unknown) => typeof t === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(t) ? toMin(t.padStart(5, '0')) : null
const list = (xs: string[]) => xs.length < 2 ? xs.join() : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`
export const nobody = (i: Inputs) => checks(i, 'whatif').filter(c => !c.ok).map(c => c.detail).join('. ') || (i.declines.includes('Mina') ? 'Only Mina is cleared for January 7, so without Mina nobody can take it' : 'Nobody else can use the date that would become free')

/** The ride that a what-if starts from: the offer in hand if it works, or else the smallest change, which nobody has agreed to yet. */
function ride(r: Room, now: number): [number, string] {
  const i = inputs(r, now)
  if (r.seen && isFresh(r, now) && i.source === 'offer' && i.arrive <= CUTOFF) return [i.arrive, `the ride arrives at ${hhmm(i.arrive)}, as offered`]
  const hit = smallestChange({ ...i, arrive: USUAL_ARRIVAL, fresh: true })
  return [hit?.arrive ?? CUTOFF, `the ride arrives at ${hhmm(hit?.arrive ?? CUTOFF)}, which no dispatcher has agreed to yet`]
}
export function tryIdea(r: Room, now: number, t: Twist): Trial | { problem: string } {
  const now0 = inputs(r, now), [usual, assumed] = ride(r, now), what: string[] = []
  const no = (t.says_no ?? []).filter((n): n is Person => names.includes(n as Person))
  let arrive = usual
  if (t.arrive_at !== undefined || t.minutes_earlier !== undefined) {
    const at = t.arrive_at !== undefined ? clock(t.arrive_at) : USUAL_ARRIVAL - Number(t.minutes_earlier)
    if (at === null || !Number.isInteger(at) || at < 420 || at > 720) return { problem: 'Give an arrival between 07:00 and 12:00, such as 08:45.' }
    arrive = at; what.push(`the ride arrives at ${hhmm(at)}`)
  }
  const end = t.last_visit_ends === undefined ? now0.facts.finish : clock(t.last_visit_ends)
  if (end === null) return { problem: 'Give the end of the visit as a time, such as 12:30.' }
  if (no.length) what.push(`${list(no)} ${no.length === 1 ? 'says' : 'say'} no`)
  if (t.scanner_free !== undefined) what.push(`the January 7 scanner is ${t.scanner_free ? 'free' : 'offline'}`)
  if (t.interpreter_january_14 !== undefined) what.push(`${t.interpreter_january_14 ? 'an' : 'no'} interpreter is free on January 14`)
  if (t.interpreter_january_21 !== undefined) what.push(`${t.interpreter_january_21 ? 'an' : 'no'} interpreter is free on January 21`)
  if (end !== now0.facts.finish) what.push(`Mina’s visit ends at ${hhmm(end)}`)
  if (!what.length) return { problem: 'Say what should change: the ride’s arrival, who says no, the scanner, an interpreter, or when the visit ends.' }
  const base: Inputs = { ...now0, arrive: usual, fresh: true }, moved = arrive !== usual || t.arrive_at !== undefined || t.minutes_earlier !== undefined
  const next: Inputs = { ...base, arrive, declines: [...new Set([...base.declines, ...no])], facts: { ...base.facts, finish: end, scanner7: t.scanner_free ?? base.facts.scanner7, interpreter14: t.interpreter_january_14 ?? base.facts.interpreter14, interpreter21: t.interpreter_january_21 ?? base.facts.interpreter21 } }
  const after = plan(next), only = what.length === 1 && moved && arrive >= 510 && arrive <= 540
  return { title: `What if ${list(what)}?`, assumed: moved ? 'Everything else stays as it is now' : `Assumes ${assumed}`, before: moved ? currentPlan(r, now) : plan(base), beforeIs: moved ? 'As things stand now' : 'Without this change', after, why: after.earlier ? '' : nobody(next),
    ...(only && !r.receipt && !r.votes.length && ['blocked', 'found', 'whatif', 'denied'].includes(phase(r, now)) ? { show: arrive } : {}) }
}

export interface Idea { id: 'backup' | 'ride' | 'margin' | 'answers' | 'planb' | 'next' | 'partner' | 'keep'; title: string; why: string; people: number; days: number; needs: string; /** The question that opens this idea up in the chat. */ ask: string }
/** Every idea is one this page can work out or already knows. None of them invents a price, a person or a partner's answer. */
export function ideasFor(r: Room, now: number): Idea[] {
  const out: Idea[] = [], i = inputs(r, now), p = currentPlan(r, now), day = (d: number) => dateLabel(days[d])
  if (r.unknown) return [{ id: 'keep', title: 'Look up the receipt first', why: 'The reply to the confirmation was lost. Reading the receipt is safe and shows whether the change was made.', people: 0, days: 0, needs: 'One press by staff', ask: 'Was the change booked?' }]
  if (r.receipt) {
    for (const b of r.bookings ?? []) if (b.state === 'lost') out.push({ id: 'partner', title: b.again ? `Reserve the new reply for ${b.what.split(',')[0].toLowerCase()}` : 'Ask that partner for another answer', why: `Reservation ${b.id} was cancelled by the partner. The booked date still stands.`, people: 0, days: 0, needs: 'Staff', ask: 'What was cancelled, and what should staff do now?' })
    out.push({ id: 'next', title: `Offer ${day(r.receipt.open)} to someone else`, why: `The moves left ${day(r.receipt.open)} free. It is the next opening staff can fill.`, people: 0, days: 0, needs: 'Staff choose who to ask', ask: `Which date is free now, and why?` })
    return out
  }
  const open: Inputs = { ...i, arrive: USUAL_ARRIVAL, fresh: true }, hit = smallestChange(open), fits = r.seen && isFresh(r, now) && i.source === 'offer' && p.earlier > 0
  if (!r.facts.scanner7 && r.backup?.state !== 'none') { const o = recovery(r, now)?.find(x => x.id === 'backup'); if (o) out.push({ id: 'backup', title: 'Use the backup scanner', why: `The January 7 scanner is offline. The imaging desk has a second one for ${cad(o.feeCents)}, paid by the clinic.`, people: o.people, days: o.days, needs: 'Staff ask imaging, then approve the cost', ask: 'How can we recover from the scanner being offline?' }) }
  if (!fits && hit) {
    const sent = phase(r, now) === 'waiting'
    out.push(sent ? { id: 'ride', title: 'Get the ride desk’s answer', why: `Staff already asked for a ride by ${hhmm(hit.arrive)}. Nothing can be offered to patients until the dispatcher replies.`, people: hit.plan.earlier, days: hit.plan.waitDays, needs: 'The dispatcher’s reply', ask: 'Which partner needs to respond?' }
      : { id: 'ride', title: `Ask for a ride ${hit.delta} minutes earlier`, why: `Arriving by ${hhmm(hit.arrive)} is the smallest change that helps the most people. ${hhmm(hit.arrive + 1)} is already too late.`, people: hit.plan.earlier, days: hit.plan.waitDays, needs: 'Staff allow contact, then the ride desk agrees', ask: 'Who would come sooner, and when?' })
    const spare = plan({ ...open, arrive: hit.arrive - 5 })
    if (!sent && spare.earlier === hit.plan.earlier) out.push({ id: 'margin', title: 'Ask for 5 minutes to spare', why: `At ${hhmm(hit.arrive)} the ride is just in time. Arriving at ${hhmm(hit.arrive - 5)} gives the same dates with room for a small delay.`, people: spare.earlier, days: spare.waitDays, needs: 'The ride desk agrees', ask: `What if the ride arrives at ${hhmm(hit.arrive - 5)}?` })
  }
  const left = p.route.map(h => h.person).filter(x => !r.votes.includes(x))
  if (fits && left.length) out.push({ id: 'answers', title: `Get ${left.length === 1 ? `${left[0]}’s answer` : `the last ${left.length} answers`} before ${clockLabel(Date.parse(r.seen!.expiresAt)).slice(0, 5)}`, why: `The ride offer runs out then. Still to answer: ${list(left)}.`, people: p.earlier, days: p.waitDays, needs: 'Each person answers for themselves', ask: 'Who still has to answer?' })
  const [arrive] = ride(r, now), whole = plan({ ...i, arrive, fresh: true })
  if (whole.earlier > 1) {
    const no = whole.route.map(h => ({ who: h.person, p: plan({ ...i, arrive, fresh: true, declines: [...i.declines, h.person] }) })).sort((a, b) => b.p.waitDays - a.p.waitDays || b.p.earlier - a.p.earlier), best = no[0], worst = no.at(-1)!
    out.push({ id: 'planb', title: 'Know what happens if someone says no', why: `If ${best.who} says no, ${best.p.earlier} ${best.p.earlier === 1 ? 'person still moves' : 'people still move'} and ${best.p.waitDays} days are saved. If ${worst.who} says no, ${worst.p.earlier ? `${worst.p.earlier} can still move` : 'nobody can move'}.`, people: 0, days: 0, needs: 'Nothing. It is only worked out here', ask: `What if ${best.who} says no?` })
    if (out.length < 4) out.push({ id: 'next', title: `Line up someone for ${day(whole.open)}`, why: `If everyone moves, ${day(whole.open)} becomes free. Staff could offer it next.`, people: 0, days: 0, needs: 'Staff choose who to ask', ask: 'Which date is left free at the end?' })
  }
  if (!out.length) out.push({ id: 'keep', title: 'Keep every booking as it is', why: nobody(i), people: 0, days: 0, needs: 'Nothing', ask: 'Why can nobody move?' })
  return out.slice(0, 4)
}

/** One patient, as clinic staff see them. It never leaves the clinic: requests to partners that hold a name are stopped. */
export function personIn(r: Room, now: number, who: Person) {
  const n = names.indexOf(who), [arrive, assumed] = ride(r, now), i: Inputs = { ...inputs(r, now), arrive, fresh: true }, now0 = r.receipt?.gains.find(g => g.person === who)
  const could = edges({ ...i, declines: i.declines.filter(x => x !== who) })[n], mine = currentPlan(r, now).gains.find(g => g.person === who), without = plan({ ...i, declines: [...new Set([...i.declines, who])] })
  return { who, booked: now0?.to ?? n + 1, could: could.filter(d => d < (now0?.to ?? n + 1)), offered: r.receipt ? undefined : mine?.to, assumed, needs: people[who], without,
    answer: r.receipt ? now0 ? 'Said yes, and the new date is booked' : 'Keeps the first date' : r.declines.includes(who) ? 'Said no and will not be asked again' : r.votes.includes(who) ? 'Said yes to this plan' : mine ? 'Has not answered yet' : 'Nothing to answer yet' }
}

/** What each screen is for. The assistant can open one, which changes what is on the screen and nothing else. */
export const screens = {
  openings: ['Openings', 'The January 7 opening: what is in the way, the plan and the next button'],
  people: ['People', 'The four people waiting, their dates and their answers'],
  partners: ['Partners', 'The ride, imaging and interpreter desks and what each one answered'],
  activity: ['Activity', 'Everything that happened, in order, with who allowed it'],
  sameday: ['Same day', 'A second case: a patient running late today'],
  region: ['Outage drill', 'A larger drill: a scanner outage across several clinics'],
  agents: ['Agent explorer', 'Each agent, its tools and what it can never do'],
  testing: ['Testing', 'Ready-made scenarios and self checks'],
  reports: ['Reports', 'What changed and what was saved'],
  next_button: ['Next step', 'The button staff should press now, outlined on the page']
} as const
export type Screen = keyof typeof screens
