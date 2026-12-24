import assert from 'node:assert/strict'
import test from 'node:test'
import { CLOCK_START as T } from '../src/fixture.ts'
import { patientCase } from '../src/patient.ts'
import { act, needed, newRoom, phase, recovery, type Action, type Room } from '../src/room.ts'
import { tools } from '../src/tools.ts'

const run = (r: Room, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), r)
const yes = (r: Room, ...who: ('Mina' | 'Bilal' | 'Jo' | 'Noor')[]) => who.reduce((x, w) => act(x, { type: 'accept', who: w, rev: x.rev }, T), r)
const asked = () => run(newRoom(), { type: 'find' }, { type: 'review' }, { type: 'allow' }, { type: 'offer', arrive: 530 })
const confirmed = () => { const r = yes(asked(), 'Mina', 'Bilal', 'Jo', 'Noor'); return run(r, { type: 'confirm', id: 'OP-1', rev: r.rev, staff: true }) }

test('confirming reserves the ride, and the receipt keeps what was reserved', () => {
  const r = confirmed()
  assert.deepEqual(r.bookings!.map(b => [b.partner, b.state]), [['mobility', 'reserved']])
  assert.equal(r.receipt!.reserved![0].id, r.bookings![0].id)
  assert.equal(phase(r, T), 'done')
})
test('a ride withdrawn after the receipt alerts staff and Mina, and moves no date', () => {
  const r = confirmed(), gone = run(r, { type: 'unavailable' })
  assert.deepEqual(gone.receipt, r.receipt, 'the receipt is history and never changes')
  assert.equal(phase(gone, T), 'disrupted')
  assert.equal(patientCase(gone, T, 'Mina').alert, 'ride')
  for (const n of ['Bilal', 'Jo', 'Noor'] as const) assert.equal(patientCase(gone, T, n).alert, null)
  assert.match(JSON.stringify(tools.find(t => t.name === 'read_receipt')!.run(gone, T)), /CANCELLED/)
  assert.throws(() => run(gone, { type: 'rebook', partner: 'mobility' }), /NO_OFFER/)
  const late = run(gone, { type: 'offer', arrive: 531 })
  assert.throws(() => run(late, { type: 'rebook', partner: 'mobility' }), /NO_OFFER/, 'a late ride cannot stand in')
  const back = run(late, { type: 'offer', arrive: 530 }, { type: 'rebook', partner: 'mobility' })
  assert.equal(phase(back, T), 'done'); assert.notEqual(back.bookings![0].id, r.bookings![0].id)
  assert.deepEqual(back.receipt, r.receipt)
  assert.equal(phase(run(gone, { type: 'handled', partner: 'mobility' }), T), 'done')
})
test('nothing else can reopen a confirmed room', () => {
  const r = confirmed()
  for (const a of [{ type: 'review' }, { type: 'facts', patch: { scanner7: false } }, { type: 'whatIf', arrive: 520 }, { type: 'useBackup' }] as Action[]) assert.throws(() => run(r, a), /ROOM_DONE/)
})
test('a scanner failure offers solver-made ways out, and choosing one asks everybody again', () => {
  const r = yes(asked(), 'Mina'), off = run(r, { type: 'facts', patch: { scanner7: false } })
  assert.equal(phase(off, T), 'short'); assert.deepEqual(off.votes, [])
  assert.deepEqual(recovery(off, T)!.map(o => [o.id, o.people, o.days, o.feeCents]), [['backup', 4, 28, 1800], ['ride', 0, 0, 0], ['keep', 0, 0, 0]])
  assert.throws(() => run(off, { type: 'useBackup' }), /NO_OFFER/, 'nothing is chosen before imaging has answered')
  const no = run(off, { type: 'askBackup', allow: false }); assert.equal(no.contacts, off.contacts)
  const on = run(off, { type: 'askBackup', allow: true }, { type: 'useBackup' })
  assert.equal(phase(on, T), 'voting'); assert.deepEqual(on.votes, [])
  assert.deepEqual(run(on, { type: 'facts', patch: { scanner7: true } }).backup, undefined, 'the usual scanner coming back ends the need')
})
test('after a refusal the recovery options are worked out for the people who are left', () => {
  const r = asked(), left = run(r, { type: 'decline', who: 'Bilal', rev: r.rev }, { type: 'facts', patch: { scanner7: false } })
  assert.deepEqual(recovery(left, T)!.slice(0, 1).map(o => [o.people, o.days]), [[3, 28]])
})
test('what to reserve follows the plan: Jo needs the interpreter for the date Jo gets', () => {
  const r = { ...asked(), asked: { mobility: 1, imaging: 1, language: 1 } }
  assert.deepEqual(needed(r, T).map(n => n.items), [['Q7'], ['S7'], ['I21']])
  assert.deepEqual(needed(run(r, { type: 'decline', who: 'Bilal', rev: r.rev }), T).map(n => n.items), [['Q7'], ['S7'], ['I14']])
})
