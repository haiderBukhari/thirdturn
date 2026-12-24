import assert from 'node:assert/strict'
import test from 'node:test'
import { LARGE, OFFSETS, REGIONAL, assign, because, counts, dayName, eventLog, fingerprint, fits, makeWorld, offline, random, solveRegion, validateRegion, type Outage, type Policy, type Result, type World } from '../src/region.ts'

const week: Outage = { clinic: 0, from: 3, days: 3 }, both: Policy[] = ['first', 'ahead']
const failed = (w: World, o: Outage, r: Result) => validateRegion(w, o, r).filter(c => !c.ok).map(c => c.id)

test('the same seed gives the same world, answers and codes, and another seed does not', () => {
  assert.deepEqual(makeWorld(82), makeWorld(82))
  assert.notDeepEqual(makeWorld(82), makeWorld(83))
  for (const p of both) {
    const a = solveRegion(makeWorld(82), week, p), b = solveRegion(makeWorld(82), week, p)
    assert.deepEqual(a, b); assert.equal(fingerprint(a), fingerprint(b))
  }
  assert.throws(() => makeWorld(1.5)); assert.throws(() => makeWorld(-1))
})
test('a world has three clinics, two providers and fifty people with one possible booking each', () => {
  for (let s = 0; s < 50; s++) {
    const w = makeWorld(s)
    assert.equal(w.people.length, 50); assert.equal(new Set(w.people.map(p => p.booked)).size, 50)
    assert.equal(w.slots.length, 81); assert.equal(w.slots.filter(x => x.staffed).length, 60)
    assert.ok(w.people.every(p => /^P-\d\d$/.test(p.id) && fits(p, w.slots[p.booked]) && !p.refuses.includes(p.booked)))
  }
  assert.equal(dayName(0), 'Tue, Jan 12'); assert.equal(dayName(8), 'Thu, Jan 28')
  // The printed weekday and the day gaps agree with the real calendar.
  OFFSETS.forEach((d, i) => assert.equal(new Date(Date.UTC(2027, 0, 12 + d)).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }), dayName(i).slice(0, 3)))
})
test('every rule holds for both policies over 400 seeds and every outage length', () => {
  let interrupted = 0, unresolved = 0
  for (let s = 0; s < 400; s++) for (const p of both) {
    const w = makeWorld(s), o = { clinic: s % 3, from: s % 9, days: 1 + s % 3 }, before = structuredClone(w), r = solveRegion(w, o, p)
    assert.deepEqual(failed(w, o, r), [], `seed ${s} ${p}`); assert.deepEqual(w, before)
    const c = counts(w, r); interrupted += c.interrupted; unresolved += c.unresolved
    assert.equal(c.rehomed + c.unresolved, c.interrupted); assert.equal(c.unresolved, r.unresolved.length)
    for (const i of w.people.keys()) assert.ok(because(w, o, r, i).length > 20)
  }
  assert.ok(interrupted > 500 && unresolved > 50, 'the seeds must exercise both outcomes')
})
test('the validator catches each kind of broken plan', () => {
  const w = makeWorld(82), good = solveRegion(w, week, 'ahead')
  const broken = (f: (r: Result) => void) => { const r = structuredClone(good); f(r); return failed(w, week, r) }
  const frozen = w.people.findIndex((p, i) => !p.early && !p.cancelled && !good.interrupted.includes(i)), choice = good.moves.find(m => m.step === 2)!, saved = good.moves.find(m => m.step === 1)!
  const empty = w.slots.find(s => s.staffed && !good.final.includes(s.id) && !offline(week, s))!.id, late = w.slots.find(s => s.day > w.slots[w.people[choice.person].booked].day)!.id
  assert.ok(broken(r => { r.final[frozen] = r.final[choice.person] }).includes('once'))
  assert.ok(broken(r => { r.final[frozen] = empty }).includes('frozen'))
  assert.ok(broken(r => { r.final[saved.person] = w.slots.find(s => !s.staffed)!.id }).includes('dates'))
  assert.ok(broken(r => { r.final[saved.person] = saved.from }).includes('offline'))
  assert.ok(broken(r => { r.final[choice.person] = late }).includes('later'))
  assert.ok(broken(r => { r.offers = [] }).includes('agreed'))
  assert.ok(broken(r => { r.final[saved.person] = null }).includes('listed'))
  assert.ok(broken(r => { r.final[saved.person] = null; r.unresolved.push(saved.person) }).includes('missed'))
})
test('the assignment equals brute force on 400 small tables', () => {
  const next = random(7)
  for (let k = 0; k < 400; k++) {
    const n = 1 + k % 5, m = n + k % 3, v = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => i === j ? 0 : next() < .35 ? null : Math.floor(next() * 50) - 10))
    let best = -Infinity
    const go = (i: number, used: number, sum: number) => { if (i === n) { best = Math.max(best, sum); return } v[i].forEach((x, j) => { if (x !== null && !(used >> j & 1)) go(i + 1, used | 1 << j, sum + x) }) }
    go(0, 0, 0)
    const got = assign(v)
    assert.equal(new Set(got).size, n); assert.equal(got.reduce((s, j, i) => s + v[i][j]!, 0), best)
  }
  assert.deepEqual(assign([]), [])
})
/** Highest number of interrupted people who can hold different free slots, tried every way. */
const mostPossible = (w: World, o: Outage, r: Result) => {
  const held = new Set(w.people.flatMap(p => p.cancelled ? [] : [p.booked])), free = w.slots.filter(s => s.staffed && !offline(o, s) && !held.has(s.id))
  const options = r.interrupted.map(i => free.filter(s => fits(w.people[i], s) && !w.people[i].refuses.includes(s.id)).map(s => s.id))
  const go = (i: number, used: Set<number>): number => i === options.length ? 0 : Math.max(go(i + 1, used), ...options[i].filter(s => !used.has(s)).map(s => 1 + go(i + 1, new Set(used).add(s))))
  return go(0, new Set())
}
test('step 1 of look ahead rehomes as many people as any plan could, first match never beats it there', () => {
  let better = 0, tied = 0
  for (let s = 0; s < 200; s++) {
    const w = makeWorld(s), o = { clinic: s % 3, from: 3 * (s % 3), days: 3 }, a = solveRegion(w, o, 'ahead'), f = solveRegion(w, o, 'first')
    const n = counts(w, a, 1).rehomed, m = counts(w, f, 1).rehomed
    assert.equal(n, mostPossible(w, o, a), `seed ${s}`); assert.ok(m <= n)
    if (n > m) better++; else tied++
  }
  assert.ok(better > 0 && tied > better, 'most examples should tie at this size')
})
test('an outage nobody can absorb leaves every person visible and every other booking alone', () => {
  const w = makeWorld(82)
  for (const p of w.people) p.early = false
  const held = new Set(w.people.filter(p => !p.cancelled).map(p => p.booked)); for (const s of w.slots) if (!held.has(s.id)) s.staffed = false
  for (const p of both) {
    const r = solveRegion(w, week, p), c = counts(w, r)
    assert.ok(c.interrupted > 0); assert.equal(c.unresolved, c.interrupted); assert.equal(c.asked, 0); assert.equal(r.moves.length, 0)
    assert.deepEqual(failed(w, week, r), [])
    assert.equal(eventLog(w, week, r).filter(e => /staff list/.test(e.text)).length, c.interrupted)
  }
})
test('a scanner with nobody booked interrupts nobody', () => {
  const w = makeWorld(5), o = { clinic: 1, from: 0, days: 1 }
  for (const p of w.people) if (offline(o, w.slots[p.booked])) p.cancelled = true
  for (const p of both) { const r = solveRegion(w, o, p); assert.equal(counts(w, r).interrupted, 0); assert.deepEqual(failed(w, o, r), []) }
})
test('the larger size obeys the same rules', () => {
  for (let s = 1; s <= 5; s++) { const w = makeWorld(s, LARGE); assert.equal(w.people.length, 500); for (const p of both) assert.deepEqual(failed(w, week, solveRegion(w, week, p)), []) }
  assert.equal(REGIONAL.people, 50)
})
