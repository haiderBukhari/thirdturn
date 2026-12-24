// The acceptance table and lifecycle rules. Runs unchanged in Node and inside the page.
import { days, type Person } from './kit.ts'
import { CLOCK_START as T, FACTS, OFFER_LIFETIME, type Facts } from './fixture.ts'
import { plan } from './schedule.ts'
import { act, allAgreed, currentPlan, newRoom, phase, votable, type Action, type Room } from './room.ts'

export interface Scenario { id: string; label: string; arrive: number; fresh?: boolean; declines?: Person[]; facts?: Partial<Facts>; expect: [number, number, string] }
export const scenarios: Scenario[] = [
  { id: 'usual', label: 'Usual shuttle, 09:00', arrive: 540, expect: [0, 0, '2027-01-07'] },
  { id: 'late1', label: 'Arrival 08:51', arrive: 531, expect: [0, 0, '2027-01-07'] },
  { id: 'cutoff', label: 'Arrival 08:50, everyone willing', arrive: 530, expect: [4, 28, '2027-02-04'] },
  { id: 'bilal', label: '08:50, Bilal declines', arrive: 530, declines: ['Bilal'], expect: [3, 28, '2027-02-04'] },
  { id: 'jo', label: '08:50, Jo declines', arrive: 530, declines: ['Jo'], expect: [3, 28, '2027-02-04'] },
  { id: 'noor', label: '08:50, Noor declines', arrive: 530, declines: ['Noor'], expect: [3, 21, '2027-01-28'] },
  { id: 'mina', label: '08:50, Mina declines', arrive: 530, declines: ['Mina'], expect: [0, 0, '2027-01-07'] },
  { id: 'lang', label: '08:50, Bilal declines, no interpreter Jan 14', arrive: 530, declines: ['Bilal'], facts: { interpreter14: false }, expect: [1, 7, '2027-01-14'] },
  { id: 'scan', label: '08:50, January 7 scanner offline', arrive: 530, facts: { scanner7: false }, expect: [0, 0, '2027-01-07'] },
  { id: 'finish', label: '08:50, latest finish 13:00', arrive: 530, facts: { finish: 780 }, expect: [0, 0, '2027-01-07'] },
  { id: 'expired', label: '08:50, offer expired', arrive: 530, fresh: false, expect: [0, 0, '2027-01-07'] },
  { id: 'clear', label: '08:50, staff clearance removed', arrive: 530, facts: { clearance: false }, expect: [0, 0, '2027-01-07'] }
]
export function runScenario(s: Scenario) {
  const p = plan({ arrive: s.arrive, fresh: s.fresh ?? true, declines: s.declines ?? [], facts: { ...FACTS, ...s.facts } })
  const got: [number, number, string] = [p.earlier, p.waitDays, days[p.open]]
  return { ...s, got, ok: got.join() === s.expect.join() }
}

const run = (r: Room, ...as: Action[]) => as.reduce((x, a) => act(x, a, T), r)
const code = (f: () => unknown) => { try { f(); return 'OK' } catch (e) { return (e as Error).message } }
const offered = () => run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'allow' }, { type: 'offer', arrive: 530 })
const yes = (r: Room, who: Person): Room => act(r, { type: 'accept', who, rev: r.rev }, T)
const agreed = () => currentPlan(offered(), T).route.reduce((r, h) => yes(r, h.person), offered())

export const lifecycle: { label: string; test: () => boolean }[] = [
  { label: 'Refusing contact sends nothing, and trying again works', test: () => {
    const no = run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'deny' })
    const blocked = code(() => act(no, { type: 'offer', arrive: 530 }, T)) === 'NO_REQUEST'
    return no.contacts === 0 && !no.provider.asked && blocked && run(no, { type: 'review' }, { type: 'allow' }).contacts === 1
  } },
  { label: 'A refusal after an acceptance voids it and skips the person who refused', test: () => {
    const a = yes(offered(), 'Mina'), b = act(a, { type: 'decline', who: 'Bilal', rev: a.rev }, T)
    return b.votes.length === 0 && b.voided.join() === 'Mina' && currentPlan(b, T).slots.join() === '0,2,1,3' &&
      code(() => act(b, { type: 'accept', who: 'Jo', rev: a.rev }, T)) === 'CONFLICT' && code(() => yes(b, 'Bilal')) === 'NOT_AFFECTED'
  } },
  { label: 'A changed offer clears every answer', test: () => {
    const r = act(agreed(), { type: 'offer', arrive: 531 }, T)
    return r.votes.length === 0 && currentPlan(r, T).earlier === 0 && code(() => act(r, { type: 'confirm', id: 'X', rev: r.rev, staff: true }, T)) === 'INCOMPLETE'
  } },
  { label: 'Nothing is written before every person and staff agree', test: () => {
    const r = yes(offered(), 'Mina')
    return !allAgreed(r, T) && code(() => act(r, { type: 'confirm', id: 'X', rev: r.rev, staff: true }, T)) === 'INCOMPLETE' &&
      code(() => act(agreed(), { type: 'confirm', id: 'X', rev: agreed().rev, staff: false }, T)) === 'STAFF_REQUIRED' && r.writes === 0
  } },
  { label: 'An offer that expires blocks the change at that exact moment', test: () => {
    const r = agreed(), end = T + OFFER_LIFETIME
    return votable(r, end - 1) && !votable(r, end) && code(() => act(r, { type: 'confirm', id: 'X', rev: r.rev, staff: true }, end)) === 'EXPIRED' &&
      act(r, { type: 'tick' }, end).votes.length === 0
  } },
  { label: 'Confirming twice applies once and returns the same receipt', test: () => {
    const r = agreed(), c: Action = { type: 'confirm', id: 'OP-1', rev: r.rev, staff: true }
    const one = act(r, c, T), two = act(one, c, T)
    return one.writes === 1 && two.writes === 1 && one.receipt === two.receipt && currentPlan(two, T + 2 * OFFER_LIFETIME).earlier === 4 && code(() => act(one, { ...c, id: 'OP-2' }, T)) === 'ROOM_DONE'
  } },
  { label: 'A lost reply is resolved by reading the receipt, not by writing again', test: () => {
    const r = act(agreed(), { type: 'loseReply', on: true }, T)
    const lost = act(r, { type: 'confirm', id: 'OP-1', rev: r.rev, staff: true }, T), found = act(lost, { type: 'lookup' }, T)
    return phase(lost, T) === 'unknown' && phase(found, T) === 'done' && found.writes === 1
  } },
  { label: 'A what-if can never be approved', test: () => {
    const r = act(newRoom(), { type: 'whatIf', arrive: 530 }, T)
    return currentPlan(r, T).earlier === 4 && !votable(r, T) && code(() => yes(r, 'Mina')) === 'NO_PROPOSAL'
  } },
  { label: 'An interrupted booking goes to staff and nobody is moved into it', test: () => {
    const p = currentPlan(act(offered(), { type: 'facts', patch: { interrupted: 'Bilal' } }, T), T)
    return p.slots[1] === 2 && !p.slots.some((d, i) => i !== 1 && d === 2)
  } },
  { label: 'Reset returns a clean room', test: () => { const r = newRoom(); return r.rev === 1 && !r.receipt && !r.votes.length && currentPlan(r, T).earlier === 0 } }
]
export const runLifecycle = () => lifecycle.map(l => ({ label: l.label, ok: code(() => { if (!l.test()) throw new Error('FAILED') }) === 'OK' }))
