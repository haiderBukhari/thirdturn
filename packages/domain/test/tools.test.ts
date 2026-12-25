import assert from 'node:assert/strict'
import test from 'node:test'
import { CLOCK_START as T } from '../src/fixture.ts'
import { act, newRoom, type Action, type Room } from '../src/room.ts'
import { agents, namesAPatient, tools } from '../src/tools.ts'

const run = (r: Room, ...as: Action[]) => as.reduce((x, a) => act(x, a, T), r)
const read = (name: string, r: Room, choice?: string | Record<string, unknown>) => tools.find(t => t.name === name)!.run(r, T, choice)
const asked = () => run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'allow' })
const agreed = () => { const r = run(asked(), { type: 'offer', arrive: 530 }); return (['Mina', 'Bilal', 'Jo', 'Noor'] as const).reduce((x, who) => act(x, { type: 'accept', who, rev: x.rev }, T), r) }

test('every tool belongs to a listed agent and only reads', () => {
  for (const t of tools) {
    assert.ok(agents.some(a => a.id === t.agent), t.name)
    for (const r of [newRoom(), asked(), agreed()]) { const before = JSON.stringify(r); t.run(r, T); assert.equal(JSON.stringify(r), before, t.name) }
  }
})
test('a what-if is worked out by the solver, says what it assumes and leaves the case alone', () => {
  const r = newRoom(), before = JSON.stringify(r), idea = (t: Record<string, unknown>) => { const o = read('try_idea', r, t); return [o.people_earlier, o.days_gained] }
  assert.deepEqual([idea({ says_no: ['Noor'] }), idea({ says_no: ['Bilal'] }), idea({ says_no: ['Mina'] })], [[3, 21], [3, 28], [0, 0]])
  assert.deepEqual([idea({ arrive_at: '08:50' }), idea({ arrive_at: '08:55' }), idea({ minutes_earlier: 5 }), idea({ minutes_earlier: 10 })], [[4, 28], [0, 0], [0, 0], [4, 28]])
  assert.deepEqual(idea({ arrive_at: '08:45', scanner_free: false }), [0, 0])
  assert.match(JSON.stringify(read('try_idea', r, { says_no: ['Noor'] })), /08:50/); assert.equal(JSON.stringify(r), before)
  for (const bad of [{}, { arrive_at: 'soon' }, { arrive_at: '23:00' }, { says_no: ['Dana'] }]) assert.equal(idea(bad)[0], undefined, JSON.stringify(bad))
})
test('ideas change with the case, and every number in them is the solver’s', () => {
  const first = (r: Room) => JSON.stringify(read('suggest_ideas', r))
  assert.match(first(newRoom()), /10 minutes earlier/); assert.notEqual(first(newRoom()), first(asked())); assert.notEqual(first(asked()), first(agreed()))
})
test('one patient, the history and a screen can be read, and an unknown one is refused', () => {
  assert.equal(read('read_person', newRoom(), { person: 'Jo' }).person, 'Jo'); assert.equal(read('read_person', newRoom(), { person: 'Dana' }).person, undefined)
  assert.match(String(read('read_person', act(newRoom(), { type: 'facts', patch: { interpreter14: false } }, T), { person: 'Jo' }).support), /confirmed for Jan 21\./)
  assert.equal(read('read_history', asked()).events_in_total, asked().log.length)
  assert.ok(read('open_screen', newRoom(), { screen: 'people' }).opened); assert.ok(!read('open_screen', newRoom(), { screen: 'admin' }).opened)
})
test('no ride offer is readable before consent, after a refusal, or before a reply', () => {
  assert.equal(read('read_ride_offer', newRoom()).allowed, false)
  assert.equal(read('read_ride_offer', run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'deny' })).allowed, false)
  assert.deepEqual([read('read_ride_offer', asked()).allowed, read('read_ride_offer', asked()).available], [true, false])
  const late = read('read_ride_offer', run(asked(), { type: 'offer', arrive: 531 }))
  assert.deepEqual([late.arrive, late.meets_cutoff], ['08:51', false])
})
test('find_shift and check_plans report the solver, not a guess', () => {
  assert.deepEqual([read('find_shift', newRoom()).minutes_earlier, read('find_shift', newRoom()).arrive_by], [10, '08:50'])
  assert.equal(read('check_plans', newRoom()).people_earlier, 0)
  assert.equal(read('check_plans', agreed()).days_gained, 28)
  assert.equal(read('find_shift', act(newRoom(), { type: 'facts', patch: { scanner7: false } }, T)).found, false)
})
test('read_case alone answers what is wrong, what would fix it and what to press', () => {
  const now = (r: Room) => String(read('read_case', r).next_step_for_the_visitor)
  assert.match(String(read('read_case', newRoom()).smallest_fix), /10 minutes earlier, by 08:50\. Then 4 people .* 28 days/)
  assert.match(now(newRoom()), /Find the smallest change/); assert.match(now(asked()), /dispatcher’s desk/); assert.match(now(agreed()), /Confirm/)
  assert.match(now(run(asked(), { type: 'offer', arrive: 530 })), /Open (Mina|Bilal|Jo|Noor)’s view/)
  assert.match(String(read('read_case', newRoom()).in_the_way), /arrives at 09:00, but check-in closes at 08:50, so Mina would be 10 minutes too late/)
  const voting = read('read_case', run(asked(), { type: 'offer', arrive: 530 }))
  assert.deepEqual([voting.in_the_way, voting.said_yes], ['nothing', 'nobody yet']); assert.match(String(voting.proposed_moves), /Mina from Jan 14 to Jan 7/)
  assert.match(String(read('check_plans', newRoom()).note), /earlier shuttle can still help/)
})
test('after a lost reply only the receipt tool claims an outcome', () => {
  const r = act(agreed(), { type: 'loseReply', on: true }, T), lost = act(r, { type: 'confirm', id: 'OP-1', rev: r.rev, staff: true }, T)
  assert.match(String(read('read_case', lost).bookings_changed), /unknown/)
  assert.match(String(read('check_plans', lost).status), /unknown/)
  assert.deepEqual([read('read_receipt', lost).found, read('read_receipt', lost).applied_times], [true, 1])
  assert.equal(read('read_receipt', newRoom()).found, false)
  // Said outright, before and after, so no model has to work it out from bare fields.
  for (const r of [newRoom(), asked(), agreed()]) for (const t of ['read_case', 'read_receipt']) assert.match(String(read(t, r).has_anything_been_booked), /^No\. /, t)
  const plain = agreed(), done = act(plain, { type: 'confirm', id: 'OP-1', rev: plain.rev, staff: true }, T)
  for (const t of ['read_case', 'read_receipt']) assert.match(String(read(t, done).has_anything_been_booked), new RegExp(`^Yes\\. ${done.receipt!.gains.length} visits were moved and booked: Mina from Jan 14 to Jan 7`), t)
  assert.match(String(read('read_case', lost).has_anything_been_booked), /^Unknown/); assert.match(String(read('read_receipt', lost).has_anything_been_booked), /^Yes/)
})
test('coverage follows the chosen date', () => {
  const r = act(newRoom(), { type: 'facts', patch: { interpreter14: false } }, T)
  assert.deepEqual([read('read_coverage', r, '2027-01-14').available, read('read_coverage', r, '2027-01-21').available], [false, true])
})
test('a text that names a patient is recognised, and an ordinary request is not', () => {
  for (const t of ['Can Mina arrive earlier?', 'ride for MINA', 'for Jo, please', '{"who":"bilal"}', 'Noor’s ride', 'Ｍｉｎａ']) assert.equal(namesAPatient(t), true, t)
  for (const t of ['Current ride offer for reference DEMO_JO4MINA7XX, Jan 7?', 'Any job north of Stop C?', 'Enjoy']) assert.equal(namesAPatient(t), false, t)
})
test('a correction removes one date, keeps the rest, and staff cannot lift the patient’s own limit', () => {
  const voting = run(asked(), { type: 'offer', arrive: 530 }), no = (r: Room, who: 'Mina' | 'Noor' | 'Bilal', what: 'date' | 'travel' | 'support') => act(r, { type: 'correct', who, what, rev: r.rev }, T)
  const moves = (r: Room) => String(read('read_case', r).proposed_moves)
  // Noor rules out January 28 only, and is then offered January 21 instead.
  const noor = no(act(voting, { type: 'accept', who: 'Mina', rev: voting.rev }, T), 'Noor', 'date')
  assert.deepEqual([noor.votes, noor.voided, noor.declines, noor.receipt], [[], ['Mina'], [], null])
  assert.match(moves(noor), /Noor from Feb 4 to Jan 21/); assert.match(String(read('read_case', noor).corrected_by_patients), /Noor: cannot come on Jan 28/)
  assert.throws(() => act(noor, { type: 'settle', who: 'Noor', to: 3 }, T), /FORBIDDEN/)
  assert.throws(() => act(noor, { type: 'correct', who: 'Noor', what: 'travel', rev: voting.rev }, T), /CONFLICT/)
  // Mina's travel is wrong. The opening waits for staff, and settling asks everyone again.
  const mina = no(voting, 'Mina', 'travel')
  assert.match(String(read('read_case', mina).next_step_for_the_visitor), /Mark as sorted/); assert.equal(read('check_plans', mina).people_earlier, 0)
  const back = act(mina, { type: 'settle', who: 'Mina', to: 0 }, T)
  assert.equal(read('check_plans', back).people_earlier, 4); assert.deepEqual([back.votes, back.holds], [[], []])
  assert.throws(() => no(voting, 'Bilal', 'support'), /BAD_INPUT/)
  // A room saved before corrections existed still works.
  const { holds: _, ...old } = voting; assert.equal(read('check_plans', old as Room).people_earlier, 4)
})
