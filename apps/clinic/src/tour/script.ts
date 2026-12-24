// What the guide says and points at. It is read from the room itself, so it can never be ahead of or behind the page.
import type { Person } from '@thirdturn/domain/kit.ts'
import { currentPlan, phase, votable, type Room } from '@thirdturn/domain/room.ts'
import { day, word } from '@thirdturn/ui/ui.tsx'

export const chapters = ['The problem', 'The fix', 'Permission', 'The ride desk', 'Their answers', 'Confirm'] as const
export interface Stop {
  key: string; chapter: number; title: string; text: string
  /** Element ids, best first. The first one on screen gets the pointer. */
  targets: string[]; press?: string
  /** A step only the visitor may take: the demo never presses it for them. */
  yours?: string
  end?: boolean
}
export function stopFor(room: Room, now: number, view: string, who: Person, live: boolean): Stop {
  const ph = phase(room, now), plan = currentPlan(room, now)
  const key = [ph, room.rev, view, view === 'patient' ? who : '', room.votes.length, room.step, room.log.length].join('/')
  const s = (chapter: number, title: string, text: string, targets: string[], press?: string, more: Partial<Stop> = {}): Stop => ({ key, chapter, title, text, targets, press, ...more })
  if (view === 'patient') {
    const mine = plan.gains.find(g => g.person === who), asked = votable(room, now) && mine && !room.votes.includes(who)
    if (asked && who === 'Bilal' && !room.declines.length) return s(4, 'Now you are Bilal', 'This page shows only Bilal’s own dates. Say no here, to see what a refusal does to everyone else.', ['decline'], 'Keep my visit')
    if (asked) return s(4, `Now you are ${who}`, `${who} can come ${mine.days} days sooner, on ${day(mine.to)}. Nothing changes unless ${who} says yes.`, ['accept'], 'Accept')
    if (room.declines.includes(who)) return s(4, `${who} said no, and that is final`, 'Nobody asks why. ThirdTurn has already worked out a new plan without this person. Go back and look.', ['next-desk', 'back-desk'], 'Return to the clinic')
    if (!mine && room.holds?.some(h => h.who === who)) return s(4, `${who} corrected a detail`, 'That date left the plan at once, and everyone else was worked out again. The booked visit never moved. Go back and look.', ['next-desk', 'back-desk'], 'Return to the clinic')
    const next = votable(room, now) && plan.route.find(h => !room.votes.includes(h.person))?.person
    return next ? s(4, `${who} said yes`, 'That answer covers this exact plan only. If the plan changes, the clinic must ask again. Next person.', ['next-person', 'back-desk'], `Open ${next}’s view`)
      : room.votes.includes(who) ? s(4, `${who} said yes, and that is everyone`, 'Nothing is booked yet. Go back to the clinic desk, where staff make the last decision.', ['next-desk', 'back-desk'], 'Return to the clinic')
      : s(4, 'Nobody is waiting for an answer here', 'Go back to the clinic desk to continue.', ['next-desk', 'back-desk'], 'Return to the clinic')
  }
  const upcoming = plan.route.find(h => !room.votes.includes(h.person))?.person
  const desk = live ? ['open-mobility'] : []
  switch (ph) {
    case 'blocked': return s(0, 'A free appointment that nobody can use', 'January 7 opened up after a cancellation. Only Mina is cleared for it, but Mina’s shuttle arrives at 09:00 and check-in closes at 08:50. First, find out what would fix that.', ['find'], 'Find the smallest change')
    case 'found': return s(1, 'Ten minutes is all it takes', 'If the shuttle came at 08:50, Mina could take January 7. That frees Mina’s old date for Bilal, then Bilal’s for Jo, then Jo’s for Noor. Four people, 28 days.', ['review', 'to-conditions'], 'Review the request')
    case 'consent': return s(2, 'Nothing leaves the clinic without a yes', 'This is exactly what the ride desk would see: a trip, a day and a time. No names. Staff decide whether to send it.', ['allow'], 'Allow contact', live ? { yours: 'Permission is yours to give, so the demo stops here.' } : {})
    case 'denied': return s(2, 'You said no, so nothing was sent', 'The ride desk never learned there was a question. Open the request again to continue.', ['review'], 'Review the request again')
    case 'waiting': return live
      ? s(3, 'The ride desk is a separate website', 'Open it in a new tab and offer 08:51 first. Then come back here. This page updates by itself.', desk, 'Open the dispatcher', { yours: 'Only the ride desk can answer, so this step is yours.' })
      : s(3, 'Now you are the ride desk', 'Only this desk can change the shuttle. Offer 08:51 first, to see that being one minute late still helps nobody.', ['offer-531'], 'Offer 08:51')
    case 'short': case 'unavailable':
      if (ph === 'short' && !room.facts.scanner7 && plan.earlier === 0 && room.seen && room.seen.arrive <= '08:50') return room.backup?.state === 'offered'
        ? s(3, 'Imaging has a second scanner', 'It costs the clinic CAD 18 and no patient pays. If staff choose it, everyone is asked again.', ['use-backup'], 'Use the backup scanner')
        : s(3, 'The scanner went offline', 'Every booking is safe and the plan is paused. Compare the ways out, then ask imaging about its second scanner.', ['ask-backup', 'allow-backup', 'keep-all'], 'Ask about the backup', live ? { yours: 'A new question needs your permission.' } : {})
      if (room.declines.includes('Mina')) return s(4, 'Mina said no, so the opening ends here', 'Only Mina was cleared for January 7. Every booking stays as it was. Start over to try another way.', ['restart'], 'Start over')
      if (room.seen && room.holds?.some(h => h.who === 'Mina' && h.to === 0)) return room.holds.some(h => h.who === 'Mina' && h.what === 'date')
        ? s(4, 'That date does not work for Mina', 'Only Mina was cleared for January 7. Every booking stays as it was. Start over to try another way.', ['restart'], 'Start over')
        : s(4, 'Mina asked for a check first', 'Staff sort out the detail with Mina. Then Mina is asked again, and decides again.', ['settle-Mina'], 'Mark as sorted')
      return live ? s(3, 'Still too late', 'The clinic read the new time at its source and checked it. Go back to the ride desk’s tab and offer 08:50.', desk, 'Open the dispatcher', { yours: 'Only the ride desk can answer, so this step is yours.' })
        : s(3, ph === 'unavailable' ? 'No earlier ride' : 'One minute late, and still nobody', 'The clinic checked the reply against the 08:50 limit and nothing moved. Now offer the time it asked for.', ['offer-530'], 'Offer 08:50')
    case 'expired': return s(3, 'The offer ran out', 'An old offer is never used. Ask the ride desk for a fresh one.', ['review'], 'Ask for a fresh offer')
    case 'voting': return !room.declines.length && !room.votes.length && plan.gains.some(g => g.person === 'Bilal')
      ? s(4, 'It fits. Now ask each person', `${word(plan.earlier)} people could come sooner, but these are only proposals. Start with Bilal, who will say no.`, ['open-Bilal'], 'Open, next to Bilal')
      : room.declines.length && !room.votes.length
        ? s(4, `${room.declines.at(-1)} stays put, and ${word(plan.earlier).toLowerCase()} still move`, `${plan.gains.find(g => g.days > 7)?.person ?? 'The next person'} now skips ahead to fill the gap. Still ${plan.waitDays} days gained. Ask the others.`, ['ask-next'], `Open ${upcoming}’s view`)
        : s(4, `${room.votes.length} of ${plan.earlier} said yes`, 'Everyone in the plan answers for themselves, on their own page.', ['ask-next'], `Open ${upcoming}’s view`)
    case 'ready': return s(5, 'Everyone said yes', 'Staff make the final decision. One press changes every date together, or none of them.', ['confirm'], 'Confirm')
    case 'whatif': return s(1, 'You are testing an idea', 'A what-if contacts nobody and cannot be approved. Clear it to go on.', ['clear-whatif'], 'Clear the what-if')
    case 'unknown': return s(5, 'The reply was lost', 'Never send a change twice to be sure. Read the receipt instead.', ['lookup'], 'Look up the receipt')
    case 'disrupted': return s(5, 'A partner took something back', 'The dates stand and the receipt is history, but a booked visit now misses a service. Staff reserve a new reply, or arrange it another way.', ['rebook', 'handled'], room.bookings?.some(b => b.again) ? 'Reserve the new reply' : 'Arranged another way')
    case 'done': return room.log.some(e => e.what === 'Repeated the same confirmation')
      ? s(5, `Done. ${word(plan.earlier)} people come sooner, ${plan.waitDays} days of waiting gone`, 'Confirmed twice, applied once. Now try a different case, or look at how the agents work.', [], undefined, { end: true })
      : s(5, 'Confirmed. What if someone presses twice?', 'Send the very same confirmation again. The clinic returns the same receipt and changes nothing.', ['again'], 'Send the same confirmation again')
  }
}
