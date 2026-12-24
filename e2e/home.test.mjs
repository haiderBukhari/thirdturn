// The public homepage. Every number it shows is compared with the scheduling code itself.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { after, before, describe, it as test } from 'node:test'
import { FACTS } from '../packages/domain/src/fixture.ts'
import { names } from '../packages/domain/src/kit.ts'
import { plan } from '../packages/domain/src/schedule.ts'
import { click, heading, open, origins, person, standIn } from './helpers.mjs'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const at = (arrive, declines = []) => plan({ arrive, fresh: true, declines, facts: FACTS })
const visit = async (size, options) => { const p = await person(sys.browser, errors, size, options); await p.goto(origins.clinic); await heading(p, 'What could ten minutes change?'); return p }

describe('homepage', { concurrency: 4 }, () => {
test('all 31 arrival times, by keyboard, show what the solver returns', { timeout: 40_000 }, async () => {
  const p = await visit(undefined, { reducedMotion: 'reduce' }); await p.focus('#arrival')
  for (let m = 540; m >= 510; m--) {
    assert.equal(await p.inputValue('#arrival'), String(m))
    const want = at(m), text = await p.locator('.outcome > p').first().innerText()
    assert.match(text, want.earlier ? new RegExp(`${['', 'one', 'two', 'three', 'four'][want.earlier]} p.* ${want.waitDays} days`) : new RegExp(`${m - 530} minutes? late.*Nobody can move`), `${m}: ${text}`)
    assert.equal(await p.locator('.pill small').count(), want.gains.length)
    await p.keyboard.press('ArrowLeft')
  }
})
test('each refusal shows the replanned result, and 1,024 patterns agree', { timeout: 40_000 }, async () => {
  const p = await visit(), heights = await p.evaluate(() => [...document.querySelectorAll('.pill')].map(e => Math.round((e.querySelector('em') ?? e).getBoundingClientRect().top)))
  assert.equal(new Set(heights).size, 1, 'everyone sits on the line when the page opens')
  for (const n of names) { await click(p, 'no-' + n); const want = at(530, [n]); assert.equal((await p.locator('.under .totals dd').allInnerTexts()).slice(0, 2).join(), `${want.earlier} of 4,${want.waitDays}`, n) }
  await click(p, 'run-proof'); await p.locator('.score', { hasText: '1,024 of 1,024' }).waitFor()
  await click(p, 'say-no'); await p.locator('.choice', { hasText: 'Nothing was sent' }).waitFor(); await click(p, 'ask-again', 'desk-scan', 'say-yes'); await p.locator('.choice', { hasText: 'January 7 at 09:00' }).waitFor()
  assert.deepEqual(p.partnerRequests, [], 'the homepage itself contacts no partner')
})
test('the page opens before the assistant, behind one waiting screen', { timeout: 40_000 }, async () => {
  const c = await sys.browser.newContext(), p = await c.newPage(), screen = () => p.locator('.opening').isVisible()
  let more; const held = new Promise(ok => { more = ok })
  await p.route(/\/runtime\//, () => {}) // The assistant never arrives.
  await p.route(/\/api\/room$/, r => held.then(() => r.continue()))
  await p.goto(origins.clinic + '/app', { waitUntil: 'commit' })
  await p.getByText('Opening the clinic desk').waitFor(); assert.equal(await p.getByText('taking longer').isVisible(), false)
  more(); await p.locator('.shell').waitFor(); assert.equal(await screen(), false)
  await p.goto(origins.clinic, { waitUntil: 'commit' }); await heading(p, 'What could ten minutes change?'); assert.equal(await screen(), false)
  // A clinic server that does not answer gets a way forward, not an endless wait.
  await p.route(/\/api\/room$/, r => r.abort()); await p.goto(origins.clinic + '/app', { waitUntil: 'commit' })
  await heading(p, 'This page could not open.'); await p.getByRole('button', { name: 'Try again' }).waitFor()
  await c.close()
})
test('the study is cited with its limits and a link', { timeout: 20_000 }, async () => {
  const p = await visit(); const words = await p.locator('.study').innerText()
  assert.match(words, /ten US health systems chosen for how well their automated waitlists fill, eight left out/); assert.match(words, /do not describe every clinic/)
  assert.equal(await p.locator('.waiting h2').evaluate(e => getComputedStyle(e).textAlign), 'start', 'no style of another screen leaks in')
  assert.equal(await p.locator('#study').getAttribute('href'), 'https://doi.org/10.2196/90091')
})
test('launch, back, the direct address and old links', { timeout: 40_000 }, async () => {
  const p = await visit(); await click(p, 'launch'); await heading(p, 'January 7 is open'); await p.locator('.tr-story[open]').waitFor(); await click(p, 'story-skip'); assert.equal(new URL(p.url()).pathname, '/app')
  await click(p, 'view-reports'); await click(p, 'home'); await heading(p, 'What could ten minutes change?'); assert.equal(p.url(), origins.clinic + '/')
  await p.goBack(); await heading(p, 'Looking ahead'); await p.goto(origins.clinic + '/app#/testing'); await heading(p, 'checks pass')
  const q = await person(sys.browser, errors); await q.goto(origins.clinic + '/#/people'); await heading(q, 'People on this chain'); assert.equal(q.url(), origins.clinic + '/app#/people')
  const r = await visit(); await standIn(r); await click(r, 'ask'); await r.fill('#ns-input', 'Say nothing'); await r.press('#ns-input', 'Enter'); await r.locator('#ns-msgs .ns-msg.bot', { hasText: 'empty reply' }).waitFor()
})
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem and no sideways scrolling, ${look}`, { timeout: 40_000 }, async () => {
  const p = await visit(look === 'light' ? undefined : { width: 360, height: 740 }, { reducedMotion: 'reduce' }), bad = []
  await p.evaluate(l => { document.documentElement.dataset.look = l }, look)
  for (const step of ['', 'ten', 'say-yes']) { if (step) await click(p, step); await p.waitForTimeout(500); await p.evaluate(axe); bad.push(...await p.evaluate(async () => (await window.axe.run({ exclude: ['#assistant'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 4).map(n => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(', ')}`))) }
  assert.deepEqual(bad, []); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errors, [])
})
})
