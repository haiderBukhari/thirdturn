import assert from 'node:assert/strict'
import test from 'node:test'
import { hhmm, toMin } from '../src/fixture.ts'
import { FACTS, asks, cases, chosen, ladder, newDay, nextAsk, orders, outcome, step, type Day, type Facts, type Outcome, type Step } from '../src/sameday.ts'

const f = (o: Partial<Facts> = {}): Facts => ({ ...FACTS, ...o })
const times = (o: Outcome) => Object.fromEntries(o.people.map(p => [p.name, [p.before, p.after].map(t => t === null ? null : hhmm(t))]))
const run = (...s: Step[]): Day => s.reduce(step, newDay())
const jo: Partial<Facts> = { declines: ['Jo'] }

test('spec table: the usual shuttle is free and two others move', () => {
  const o = outcome('shuttle', f())
  assert.equal(o.works, true); assert.equal(o.fare, 0); assert.deepEqual(o.others, ['Bilal', 'Jo']); assert.equal(hhmm(o.arrive), '09:45')
  assert.deepEqual(times(o), { Mina: [null, '10:00'], Bilal: ['09:30', '09:00'], Jo: ['10:00', '09:30'] })
  assert.deepEqual([o.visit!.scanEnds, o.visit!.atDesk, o.visit!.specialist, o.visit!.pickup].map(hhmm), ['10:20', '10:50', '11:00', '12:30'])
  assert.equal(hhmm(o.deadline), '09:50'); assert.equal(o.date, 'January 7'); assert.equal(o.reason, null)
})
test('spec table: the paid ride costs CAD 18 and nobody else moves', () => {
  const o = outcome('paid', f())
  assert.equal(o.works, true); assert.equal(o.fare, 18); assert.deepEqual(o.others, []); assert.equal(hhmm(o.arrive), '08:45')
  assert.deepEqual(times(o), { Mina: [null, '09:00'], Bilal: ['09:30', '09:30'], Jo: ['10:00', '10:00'] })
  assert.equal(hhmm(o.deadline), '08:50')
})
test('after Jo says no, 09:20 works with only Bilal moving and 09:21 fails', () => {
  const at = (t: string) => outcome('shuttle', f({ ...jo, shuttle: toMin(t) }))
  const ok = at('09:20')
  assert.equal(ok.works, true); assert.deepEqual(ok.others, ['Bilal']); assert.equal(hhmm(ok.deadline), '09:20')
  assert.deepEqual(times(ok), { Mina: [null, '09:30'], Bilal: ['09:30', '09:00'], Jo: ['10:00', '10:00'] })
  const bad = at('09:21')
  assert.equal(bad.works, false); assert.equal(bad.reason, 'arrival'); assert.match(bad.why, /by 09:20.*1 minute too late/); assert.equal(bad.date, 'February 4')
  assert.deepEqual(times(bad), { Mina: [null, null], Bilal: ['09:30', '09:30'], Jo: ['10:00', '10:00'] })
  assert.equal(at('09:45').works, false)
})
test('arriving by 08:50 moves nobody, 08:51 needs Bilal', () => {
  for (const x of [f(), f(jo), f({ declines: ['Bilal', 'Jo'], interpreter: false })]) { const o = outcome('shuttle', { ...x, shuttle: 530 }); assert.equal(o.works, true); assert.deepEqual(o.others, []) }
  assert.deepEqual(outcome('shuttle', f({ shuttle: 531 })).others, ['Bilal'])
  assert.deepEqual(ladder(f()).map(r => [hhmm(r.latest), r.moves]), [['08:50', []], ['09:20', ['Bilal']], ['09:50', ['Bilal', 'Jo']]])
  assert.deepEqual(ladder(f(jo)).map(r => hhmm(r.latest)), ['08:50', '09:20'])
})
test('the interpreter and Bilal are both required for the free route', () => {
  const a = outcome('shuttle', f({ interpreter: false })); assert.equal(a.reason, 'arrival'); assert.equal(hhmm(a.deadline), '09:20'); assert.match(a.why, /interpreter/)
  const b = outcome('shuttle', f({ declines: ['Bilal'] })); assert.equal(b.reason, 'arrival'); assert.equal(hhmm(b.deadline), '08:50')
})
test('budget: zero and 17 exclude the paid ride, 18 allows it, not asked is still a question', () => {
  const at = (budget: number | null) => outcome('paid', f({ budget }))
  assert.deepEqual([0, 17, 18, 30].map(b => at(b).works), [false, false, true, true]); assert.equal(at(0).reason, 'fare')
  assert.equal(outcome('shuttle', f({ budget: 0 })).works, true)
  for (const b of [null, 18, 30]) assert.equal(nextAsk(run({ type: 'set', facts: { budget: b } }, { type: 'pick', route: 'paid' })), 'Mina')
})
test('a late finish rules out both, whatever the arrival', () => {
  for (const id of ['shuttle', 'paid'] as const) { const o = outcome(id, f({ finish: 780 })); assert.equal(o.works, false); assert.equal(o.reason, 'finish'); assert.equal(o.date, 'February 4') }
  assert.equal(outcome('shuttle', f({ finish: 780, shuttle: 510 })).works, false)
  assert.deepEqual([735, 736].map(finish => outcome('paid', f({ finish })).works), [true, false])
})
test('Mina keeps February 4 in all three guardrail cases', () => {
  for (const c of cases) for (const id of ['shuttle', 'paid'] as const) { const o = outcome(id, step(newDay(), { type: 'case', id: c.id }).facts); assert.equal(o.works, false, `${c.id} ${id}`); assert.equal(o.date, 'February 4') }
})
test('no proposed order ever breaks a rule, over every arrival and answer', () => {
  for (let shuttle = 500; shuttle <= 620; shuttle++) for (const interpreter of [true, false]) for (const declines of [[], ['Jo'], ['Bilal'], ['Bilal', 'Jo']] as Facts['declines'][]) {
    const x = f({ shuttle, interpreter, declines }), o = outcome('shuttle', x)
    assert.equal(o.works, shuttle <= o.deadline)
    assert.ok(o.others.every(n => !declines.includes(n))); if (!interpreter) assert.ok(!o.others.includes('Jo'))
    const after = o.people.map(p => p.after); assert.equal(new Set(after).size, 3)
    if (o.visit) assert.ok(shuttle + 10 <= o.visit.scan && o.visit.atDesk <= 650)
  }
  assert.ok(orders(f()).length === 3)
})
test('people are asked one at a time and staff confirm once', () => {
  let d = run({ type: 'pick', route: 'shuttle' })
  assert.deepEqual(asks(chosen(d)!), ['Mina', 'Bilal', 'Jo'])
  assert.equal(step(d, { type: 'confirm' }), d); assert.equal(step(d, { type: 'answer', who: 'Jo', yes: true }), d)
  for (const who of ['Mina', 'Bilal', 'Jo'] as const) { assert.equal(nextAsk(d), who); assert.equal(step(d, { type: 'confirm' }).receipt, null); d = step(d, { type: 'answer', who, yes: true }) }
  d = step(d, { type: 'confirm' }); assert.equal(d.receipt!.id, 'SD-0107-A')
  assert.equal(step(d, { type: 'confirm' }), d); assert.equal(step(d, { type: 'set', facts: { finish: 780 } }), d); assert.deepEqual(step(d, { type: 'reset' }), newDay())
})
test('a no, or a changed fact, clears earlier answers', () => {
  const yes = (who: 'Mina' | 'Bilal' | 'Jo', y = true): Step => ({ type: 'answer', who, yes: y })
  const d = run({ type: 'pick', route: 'shuttle' }, yes('Mina'), yes('Bilal'), yes('Jo', false))
  assert.deepEqual(d.yes, []); assert.equal(d.cleared, true); assert.equal(chosen(d)!.works, false); assert.equal(outcome('paid', d.facts).works, true)
  assert.deepEqual(run({ type: 'pick', route: 'shuttle' }, yes('Mina'), { type: 'set', facts: { shuttle: 580 } }).yes, [])
  const no = run({ type: 'pick', route: 'paid' }, yes('Mina', false)); assert.equal(chosen(no)!.reason, 'refused'); assert.equal(no.facts.budget, null); assert.equal(outcome('shuttle', no.facts, no.refused).works, true)
})
