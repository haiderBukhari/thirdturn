import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { after, before, describe, it as test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { LARGE, REGIONAL, because, counts, fingerprint, makeWorld, solveRegion } from '../packages/domain/src/region.ts'

const file = process.env.DEMO_FILE ?? fileURLToPath(new URL('../apps/clinic/dist/index.html', import.meta.url)), url = pathToFileURL(file) + '#/region'
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const week = { clinic: 0, from: 3, days: 3 }, errors = []
let browser
before(async () => { browser = await chromium.launch({ channel: 'chrome', args: process.env.CHROME_ARGS?.split(';') ?? [] }) }); after(() => browser?.close())
const open = async (size = { width: 1440, height: 900 }, options = {}) => {
  const p = await (await browser.newContext({ viewport: size, ...options })).newPage()
  p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.locator('h1', { hasText: 'scanner is offline' }).waitFor(); return p
}
const shown = async p => ({ lost: +await p.innerText('#rg-count-lost'), new: +await p.innerText('#rg-count-new'), staff: +await p.innerText('#rg-count-staff'), early: +await p.innerText('#rg-count-early') })
const wanted = (c, optional = c.optional) => ({ lost: c.interrupted, new: c.rehomed, staff: c.unresolved, early: optional })
const table = async p => Object.fromEntries((await p.locator('#rg-compare tbody tr').all().then(rows => Promise.all(rows.map(r => r.locator('th,td').allInnerTexts())))).map(([k, f, a]) => [k, [f, a]]))
const finish = async p => { await p.click('#rg-next'); await p.click('#rg-next'); await p.locator('#rg-compare').waitFor() }

describe('outage drill', { concurrency: 3 }, () => {
test('the screen shows exactly what the domain functions calculate, step by step', async () => {
  const p = await open(), w = makeWorld(82), a = solveRegion(w, week, 'ahead'), f = solveRegion(w, week, 'first'), ca = counts(w, a), cf = counts(w, f)
  assert.deepEqual(await shown(p), { lost: ca.interrupted, new: 0, staff: ca.interrupted, early: 0 })
  await p.click('#rg-next'); assert.deepEqual(await shown(p), wanted(counts(w, a, 1)))
  await p.click('#rg-next'); assert.deepEqual(await shown(p), wanted(ca))
  await p.click('#rg-policy-first'); assert.deepEqual(await shown(p), wanted(cf))
  const t = await table(p)
  for (const [label, key] of [['Lost their scan', 'interrupted'], ['Have a new date', 'rehomed'], ['Need staff', 'unresolved'], ['Came earlier by choice', 'optional'], ['Days earlier in total', 'days'], ['People asked', 'asked'], ['Offers made', 'offers']]) assert.deepEqual(t[label], [String(cf[key]), String(ca[key])], label)
  assert.deepEqual(t['Result code'], [fingerprint(f), fingerprint(a)]); assert.ok(t['Time to solve'].every(x => / ms$/.test(x)))
  assert.equal(await p.locator('.rg-people .rg-chip').count(), w.people.filter(x => !x.cancelled).length)
})
test('replay gives the same result, and another outage matches the domain too', async () => {
  const p = await open(); await finish(p); const code = (await table(p))['Result code'], was = await shown(p)
  await p.click('#rg-replay'); assert.equal((await shown(p)).new, 0)
  await p.locator('#rg-compare').waitFor(); assert.deepEqual((await table(p))['Result code'], code); assert.deepEqual(await shown(p), was)
  await p.locator('.rg-next', { hasText: 'same result' }).waitFor()
  await p.selectOption('#rg-scanner', '1'); await p.selectOption('#rg-from', '7'); await p.fill('#rg-seed', '14'); await finish(p)
  const w = makeWorld(14), o = { clinic: 1, from: 7, days: 2 }; assert.deepEqual(await shown(p), wanted(counts(w, solveRegion(w, o, 'ahead'))))
  await p.click('#rg-another'); assert.equal(await p.inputValue('#rg-seed'), '15')
})
test('an unresolved person stays listed, and selecting them gives before, after and why', async () => {
  const p = await open(), w = makeWorld(82), r = solveRegion(w, week, 'first'), i = r.unresolved[0], id = w.people[i].id
  await finish(p); await p.click('#rg-policy-first'); assert.equal(await p.locator('#rg-unresolved li').count(), r.unresolved.length)
  await p.click(`#rg-list-${id}`); assert.equal(await p.innerText('#rg-why'), because(w, week, r, i))
  assert.match(await p.innerText('.rg-person .facts'), /Before[\s\S]*North[\s\S]*After[\s\S]*No date/)
  // Keyboard: one tab stop in the calendar, arrows move between people, Enter opens one.
  await p.focus(`#rg-person-${id}`); await p.keyboard.press('ArrowRight'); const next = await p.evaluate(() => document.activeElement.id)
  assert.match(next, /^rg-person-/); assert.notEqual(next, `rg-person-${id}`); assert.equal(await p.locator('.rg-spot button[tabindex="0"]').count(), 1)
  await p.keyboard.press('Enter'); assert.equal(await p.innerText('.rg-title h2'), next.replace('rg-person-', ''))
})
test('many examples: counts match the domain, and a large run can be stopped', async () => {
  const p = await open(), want = [0, 0, 0]
  for (let s = 1; s <= 200; s++) { const w = makeWorld(s, REGIONAL), d = counts(w, solveRegion(w, week, 'ahead')).rehomed - counts(w, solveRegion(w, week, 'first')).rehomed; want[d > 0 ? 0 : d ? 2 : 1]++ }
  await p.click('#rg-many'); await p.locator('#rg-tally[data-done="200"][data-busy=false]').waitFor()
  assert.deepEqual((await p.locator('#rg-tally .rg-bars').first().locator('b').allInnerTexts()).map(Number), want)
  assert.match(await p.innerText('#rg-measured'), /^All 400 plans passed every rule check\. Measured in this browser/)
  await p.click('#rg-size-large'); await p.click('#rg-many'); await p.locator('#rg-tally:not([data-done="0"])').waitFor(); await p.click('#rg-stop'); await p.locator('#rg-tally[data-busy=false]').waitFor()
  const done = +await p.getAttribute('#rg-tally', 'data-done'); assert.ok(done > 0 && done < 25, `stopped at ${done}`)
  await p.waitForTimeout(200); assert.equal(+await p.getAttribute('#rg-tally', 'data-done'), done); assert.equal(LARGE.people, 500)
})
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem found by axe, ${look}`, async () => {
  const p = await open(undefined, { reducedMotion: 'reduce' }), bad = []; if (look === 'dark') await p.evaluate(() => { document.documentElement.dataset.look = 'dark' })
  await p.evaluate(axe)
  const audit = async where => { await p.waitForTimeout(400); bad.push(...await p.evaluate(async () => (await window.axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)).then(v => v.map(x => `${where} ${x}`))) }
  await audit('outage'); await finish(p); await p.locator('#rg-unresolved button').first().click(); await p.click('#rg-many'); await p.locator('#rg-tally[data-busy=false]').waitFor()
  for (const s of await p.locator('.rg-more summary').all()) await s.click()
  await audit('finished'); assert.deepEqual(bad, [])
})
test('nothing scrolls sideways at 360 pixels', async () => {
  const p = await open({ width: 360, height: 740 }), wide = async w => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.body').scrollWidth <= document.querySelector('.body').clientWidth), w)
  await wide('outage'); await finish(p); await wide('finished'); await p.click('#rg-many'); await p.locator('#rg-tally[data-busy=false]').waitFor(); await wide('many')
})
})
test('no page errors in any of them', () => assert.deepEqual(errors, []))
