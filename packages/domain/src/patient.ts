import { names, type Person } from './kit.ts'
import { people } from './fixture.ts'
import { currentPlan, votable, type Room } from './room.ts'
import type { Topic } from './schedule.ts'

/** Everything one patient may see. No other names, votes, counts or reasons. */
export interface PatientCase {
  who: Person; rev: number; own: number
  offer: { to: number; days: number } | null
  booked: { to: number } | null
  said: boolean; kept: boolean; cut: boolean; again: boolean; unknown: boolean
  /** The last thing this person corrected. */
  fixed: { to: number; what: Topic } | null
  travel: string; support: string; expiresAt: string | null
}
export function patientCase(room: Room, now: number, who: Person): PatientCase {
  const can = votable(room, now), mine = can ? currentPlan(room, now).gains.find(g => g.person === who) : undefined
  const booked = room.unknown ? undefined : room.receipt?.gains.find(g => g.person === who)
  const said = room.votes.includes(who), hold = room.holds?.findLast(h => h.who === who)
  return { who, rev: room.rev, own: names.indexOf(who) + 1, offer: mine ? { to: mine.to, days: mine.days } : null, booked: booked ? { to: booked.to } : null,
    said, kept: room.declines.includes(who), cut: room.facts.interrupted === who, again: room.voided.includes(who) && !!mine && !said, unknown: !!room.unknown,
    fixed: hold ? { to: hold.to, what: hold.what } : null, travel: people[who].travel, support: people[who].support, expiresAt: mine && room.seen ? room.seen.expiresAt : null }
}
