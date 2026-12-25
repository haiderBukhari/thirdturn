// What the assistant offers to answer right now, and which records its last answer really used.
import { partnerName, phase, type Partner, type Room } from '@thirdturn/domain/room.ts'
import type { Ev } from './views/Runtime.tsx'

export interface Offer { hello: string; ideas: string[] }
export function offerFor(r: Room, now: number): Offer {
  const ph = phase(r, now), no = r.declines.at(-1), again = r.voided[0]
  switch (ph) {
    case 'blocked': return { hello: 'January 7 is free, and nobody can use it yet. I can explain why, suggest ideas, test a what-if, or show you what to press.', ideas: ['Why is this appointment blocked?', 'Give me ideas for this opening', 'What if Noor says no?', 'What if the ride is only 5 minutes earlier?', 'Show me the next button', 'What does Jo need?'] }
    case 'found': case 'consent': case 'denied': return { hello: 'Ten minutes would help four people. Nothing has been sent to anyone yet.', ideas: ['Who would come sooner, and when?', 'Give me ideas for this opening', 'What if Bilal says no?', 'Why won’t 08:51 work?', 'Show me the next button', 'Has anything been booked?'] }
    case 'waiting': return { hello: 'The ride desk has the question. I can check its current offer if you allow it.', ideas: ['Which partner needs to respond?', 'Ask the ride desk for its current offer', 'What if they only offer 08:55?', 'Write a short handover note', 'Show me the next button', 'Has anything been booked?'] }
    case 'short': case 'unavailable': case 'expired': return !r.facts.scanner7 && ph === 'short' ? { hello: 'The January 7 scanner is offline, so the plan is paused. Every booking is safe.', ideas: ['Why is the plan paused?', 'How can we recover?', 'Is any booked visit at risk?', 'Show me the next button'] }
      : { hello: 'The last reply does not help yet. I can explain why.', ideas: [r.seen ? `Why won’t ${r.seen.arrive} work?` : 'Why can nobody move?', 'What is the smallest possible change?', 'Give me ideas for this opening', 'Show me the next button'] }
    case 'voting': return no ? { hello: `${no} is staying put. The plan was worked out again without ${no}.`, ideas: ['How can we still save 28 days?', 'Give me ideas for this opening', 'Whose appointment changed?', again ? `Why did ${again}’s previous approval expire?` : `Is ${no}’s visit safe?`, 'Who still has to answer?'] }
      : { hello: 'The ride fits and four dates are proposed. Nothing is booked until each person says yes and staff confirm.', ideas: ['Who still has to answer?', 'Give me ideas for this opening', 'What if Bilal says no?', 'Which dates fit Noor?', 'Write a short handover note', 'Show me the next button'] }
    case 'ready': return { hello: 'Everyone in the plan said yes. Staff make the last decision.', ideas: ['What will be booked when I confirm?', 'Is the ride reserved yet?', 'What happens if I press confirm twice?', 'Show me the next button'] }
    case 'done': return { hello: 'The change is confirmed. I can read you the receipt and what each partner reserved.', ideas: ['What exactly was committed?', 'Is transportation reserved?', 'Which date is free now?', 'What happened so far, and who allowed it?', 'What happens if the dispatcher withdraws?', 'Write a short handover note'] }
    case 'disrupted': return { hello: 'A partner cancelled something a booked visit needs. The dates still stand.', ideas: ['What was cancelled?', 'Did any date change?', 'What should staff do now?', 'Show me the next button'] }
    case 'unknown': return { hello: 'The reply to the confirmation was lost. Look up the receipt before doing anything else.', ideas: ['Was the change booked?', 'Why should I not press confirm again?'] }
    default: return { hello: 'You are testing an idea. It contacts nobody and cannot be approved.', ideas: ['What does this test show?', 'What should I do next?'] }
  }
}

export interface Source { label: string; view: 'agents' | 'activity' | 'partners' | 'openings' | 'people' }
/** Read from the runtime's trace of the last question: only tools that ran and finished are named. */
export function sourcesOf(events: Ev[], room: Room, hosts: Record<Partner, { origin: string }>): Source[] {
  const from = events.findLastIndex(e => e.kind === 'run' && e.phase === 'start'), out = new Map<string, Source>()
  for (const e of events.slice(Math.max(0, from))) {
    if (e.phase !== 'end' || e.status !== 'ok') continue
    const tool = (e.tool ?? '').replace(/^website_/, '')
    if (e.kind === 'tool' && tool === 'read_case') { out.set('case', { label: `Schedule revision ${room.rev}`, view: 'openings' }); if (room.votes.length || room.declines.length) out.set('said', { label: 'Patient responses', view: 'activity' }) }
    if (e.kind === 'tool' && /^(check_plans|find_shift|try_idea|suggest_ideas)$/.test(tool)) out.set('plan', { label: tool === 'try_idea' ? 'What-if, both solvers' : 'Calculated plan, both solvers', view: 'agents' })
    if (e.kind === 'tool' && tool === 'read_person') out.set('person', { label: 'Patient record', view: 'people' })
    if (e.kind === 'tool' && tool === 'read_history') out.set('log', { label: 'Activity record', view: 'activity' })
    if (e.kind === 'tool' && tool === 'read_receipt') out.set('receipt', { label: room.receipt ? `Receipt ${room.receipt.id}` : 'Receipt record, empty', view: 'openings' })
    if (e.kind === 'remote_call') { const p = (Object.keys(hosts) as Partner[]).find(k => new URL(hosts[k].origin).host === e.peerOrigin || hosts[k].origin === e.peerOrigin); out.set(p ?? 'partner', { label: `${p ? partnerName[p] : 'A partner'}’s own agent`, view: 'partners' }) }
  }
  return [...out.values()]
}
