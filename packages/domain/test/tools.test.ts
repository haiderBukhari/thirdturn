import assert from 'node:assert/strict'
import test from 'node:test'
import { CLOCK_START as T } from '../src/fixture.ts'
import { act, newRoom, type Action, type Room } from '../src/room.ts'
import { agents, namesAPatient, tools } from '../src/tools.ts'

const run = (r: Room, ...as: Action[]) => as.reduce((x, a) => act(x, a, T), r)
const read = (name: string, r: Room, choice?: string) => tools.find(t => t.name === name)!.run(r, T, choice)
const asked = () => run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'allow' })
const agreed = () => { const r = run(asked(), { type: 'offer', arrive: 530 }); return (['Mina', 'Bilal', 'Jo', 'Noor'] as const).reduce((x, who) => act(x, { type: 'accept', who, rev: x.rev }, T), r) }

test('every tool belongs to a listed agent and only reads', () => {
  for (const t of tools) {
    assert.ok(agents.some(a => a.id === t.agent), t.name)
    for (const r of [newRoom(), asked(), agreed()]) { const before = JSON.stringify(r); t.run(r, T); assert.equal(JSON.stringify(r), before, t.name) }
  }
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
test('after a lost reply only the receipt tool claims an outcome', () => {
  const r = act(agreed(), { type: 'loseReply', on: true }, T), lost = act(r, { type: 'confirm', id: 'OP-1', rev: r.rev, staff: true }, T)
  assert.match(String(read('read_case', lost).bookings_changed), /unknown/)
  assert.match(String(read('check_plans', lost).status), /unknown/)
  assert.deepEqual([read('read_receipt', lost).found, read('read_receipt', lost).applied_times], [true, 1])
  assert.equal(read('read_receipt', newRoom()).found, false)
})
test('coverage follows the chosen date', () => {
  const r = act(newRoom(), { type: 'facts', patch: { interpreter14: false } }, T)
  assert.deepEqual([read('read_coverage', r, '2027-01-14').available, read('read_coverage', r, '2027-01-21').available], [false, true])
})
test('a text that names a patient is recognised, and an ordinary request is not', () => {
  for (const t of ['Can Mina arrive earlier?', 'ride for MINA', 'for Jo, please', '{"who":"bilal"}', 'Noor’s ride', 'Ｍｉｎａ']) assert.equal(namesAPatient(t), true, t)
  for (const t of ['Current ride offer for reference DEMO_JO4MINA7XX, Jan 7?', 'Any job north of Stop C?', 'Enjoy']) assert.equal(namesAPatient(t), false, t)
})
