import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
// @ts-ignore plain JavaScript module
import { room as rehearsal } from '../../../ThirdTurn-Engineering-Kit/engine/rehearsal.mjs'
// @ts-ignore plain JavaScript module
import { fromFacts } from '../../../ThirdTurn-Engineering-Kit/engine/evidence.mjs'
import { FACTS, CLOCK_START as T, makeQuote, rideRequest } from '../src/fixture.ts'
import { days, names, solve, edgesFor } from '../src/kit.ts'
import { plan, planFrom, smallestChange, sweep } from '../src/schedule.ts'
import { act, currentPlan, newRoom, type Action } from '../src/room.ts'
import { runLifecycle, runScenario, scenarios } from '../src/selfcheck.ts'

const kit = (p: string) => JSON.parse(readFileSync(new URL('../../../ThirdTurn-Engineering-Kit/' + p, import.meta.url), 'utf8'))
const base = { arrive: 540, fresh: true, declines: [], facts: FACTS }

for (const s of scenarios) test('scenario: ' + s.label, () => assert.deepEqual(runScenario(s).got, s.expect))
for (const l of runLifecycle()) test('lifecycle: ' + l.label, () => assert.equal(l.ok, true))

test('the page scenarios expect exactly what evidence/cases.json expects', () => {
  const cases = kit('evidence/cases.json') as { inputs: object; expect: unknown[] }[]
  assert.equal(cases.length, scenarios.length)
  cases.forEach((c, i) => {
    assert.deepEqual(scenarios[i].expect, c.expect)
    const p = solve(edgesFor(c.inputs)); assert.deepEqual([p.earlier, p.waitDays, days[p.open]], runScenario(scenarios[i]).got)
  })
})
test('ten minutes is minimal, nine fails, and the sweep is a single step', () => {
  assert.equal(smallestChange(base)?.delta, 10)
  assert.deepEqual(sweep(base).map(r => r.people), [...Array(10).fill(0), ...Array(21).fill(4)])
  assert.equal(smallestChange({ ...base, declines: ['Bilal'] })?.plan.earlier, 3)
  assert.equal(smallestChange({ ...base, facts: { ...FACTS, scanner7: false } }), null)
})
test('Bilal declining gives Mina 7, Jo 14 and Noor 7 days', () => {
  assert.deepEqual(plan({ ...base, arrive: 530, declines: ['Bilal'] }).gains.map(g => [g.person, g.days]), [['Mina', 7], ['Jo', 14], ['Noor', 7]])
})
test('both solvers agree on every one of the 1,024 graphs, moves included', () => {
  for (let mask = 0; mask < 1024; mask++) {
    let b = 0
    planFrom(names.map((_, i) => Array.from({ length: i + 1 }, (_, d) => d).filter(() => mask & (1 << b++))))
  }
})
test('the room matches engine/rehearsal.mjs on the inputs they share', () => {
  for (const arrive of [540, 531, 530]) for (const who of [null, ...names]) {
    const k = rehearsal(); k.update(0, arrive, 0)
    let r = ([{ type: 'find' }, { type: 'review' }, { type: 'allow' }, { type: 'offer', arrive }] as Action[]).reduce((x, a) => act(x, a, T), newRoom())
    assert.deepEqual(currentPlan(r, T).slots, k.propose(1).slots)
    if (!who || !k.propose(1).route.some((h: { person: string }) => h.person === who)) continue
    k.vote(1, who, false, 2); r = act(r, { type: 'decline', who, rev: r.rev }, T)
    assert.deepEqual(currentPlan(r, T).slots, k.propose(3).slots); assert.deepEqual(r.votes, k.state().votes)
  }
})
test('the dispatcher offer passes the kit evidence checks as a ride-quote', () => {
  const now = Date.parse('2027-01-04T15:00:00Z'), ride = makeQuote(3, 530, 750, now), cov = kit('contracts/coverage.example.json')
  const facts = (r: unknown) => fromFacts({ now, cleared: true, request: { ...rideRequest }, ride: r, scan: kit('contracts/imaging-window.example.json'), jan14: cov,
    jan21: { ...cov, serviceDate: '2027-01-21', coverageId: 'I21' }, sources: { ride: { id: 'Q7', revision: 3 }, scan: { id: 'S7', revision: 4 }, jan14: { id: 'I14', revision: 5 }, jan21: { id: 'I21', revision: 5 } } })
  assert.deepEqual(facts(ride).reasons, []); assert.equal(facts(ride).plan.earlier, 4)
  assert.deepEqual(facts(makeQuote(3, 531, 750, now)).reasons, ['RIDE_LATE'])
  assert.deepEqual(Object.keys(ride).sort(), Object.keys(kit('contracts/ride-quote.example.json')).sort())
  assert.deepEqual({ ...rideRequest }, kit('contracts/ride-request.example.json'))
})
