// Agents, Testing, Activity and Reports on the offline page. No server, no network, no model.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { after, before, describe, it as test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const file = process.env.DEMO_FILE ? pathToFileURL(resolve(process.env.DEMO_FILE)).href : new URL('../apps/clinic/dist/index.html', import.meta.url).href
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const evidence = JSON.parse(readFileSync(fileURLToPath(new URL('../ThirdTurn-Engineering-Kit/evidence/results.json', import.meta.url)), 'utf8'))
const views = ['agents', 'testing', 'activity', 'reports'], errors = []
let browser
before(async () => { browser = await chromium.launch({ channel: 'chrome' }) }); after(async () => { await browser.close() })
async function page(hash, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), p = await context.newPage()
  p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message)); await p.goto(`${file}#/${hash}`); await p.locator('main h1').waitFor()
  return p
}
const go = async (p, view) => { await p.evaluate(v => { location.hash = '#/' + v }, view); await p.locator(`#view-${view}[aria-current=page]`).waitFor({ state: 'attached' }) }
const click = async (p, ...ids) => { for (const id of ids) await p.click('#' + id) }
const main = p => p.locator('main').innerText()

/** Written for this test only, in the shape of runtime/trace.js. It never ships with the page. */
const pretend = () => {
  const bus = Object.assign(new EventTarget(), { events: [] }); let seq = 0
  const put = e => bus.events.push({ seq: seq++, wall: Date.UTC(2027, 0, 4, 15), t: e.startedAt ?? 0, ...e })
  const span = (id, kind, parent, startedAt, durationMs, extra = {}, end = {}) => { const s = { id, kind, parent, startedAt, origin: 'clinic.test', ...extra }; put({ phase: 'start', status: 'running', ...s }); put({ phase: 'end', status: 'ok', durationMs, ...s, ...end }) }
  span('r1', 'run', null, 0, 9400, { input: 'TEST: can the ride come earlier?' }, { answerPreview: 'TEST answer: the ride arrives at 08:50.' })
  span('a1', 'agent', 'r1', 10, 9300, { agent: 'clinic_desk' }); span('m1', 'model_call', 'a1', 20, 2500); span('t1', 'tool', 'a1', 2600, 12, { tool: 'website_read_case', toolKind: 'website' })
  span('t2', 'tool', 'a1', 2700, 4000, { tool: 'ride_agent', toolKind: 'remote network' }); span('c1', 'remote_call', 't2', 3000, 3600, { peerOrigin: 'rides.test', brand: 'Mobility Desk' })
  span('r2', 'run', null, 20000, 3000, { input: 'TEST: and the scanner?' }, { answerPreview: 'TEST answer: nothing was contacted.' }); span('a2', 'agent', 'r2', 20010, 2900, { agent: 'clinic_desk' }); span('t3', 'tool', 'a2', 20100, 900, { tool: 'scan_agent', toolKind: 'remote network' })
  put({ phase: 'note', kind: 'consent', parent: 't3', peerOrigin: 'scans.test', decision: 'declined', t: 20900 })
  globalThis.thirdturnAssistant = { engine: { publisherFundedLLM: true, byokKey: '', trace: bus }, needsKey: () => false }; dispatchEvent(new Event('thirdturn:assistant'))
}

describe('insight screens', { concurrency: 4 }, () => {
test('agents: the network follows staff permission and a tool answers in words', async () => {
  const p = await page('agents')
  assert.match(await main(p), /The AI has not been asked anything yet/)
  await click(p, 'agent-mobility'); await p.locator('.panel h2', { hasText: 'Mobility desk agent' }).waitFor(); assert.match(await p.locator('.panel').innerText(), /Book, change or cancel a ride[\s\S]*Not allowed yet/)
  await click(p, 'run-tool'); await p.locator('.in-say', { hasText: 'Not allowed. Staff have not said yes' }).waitFor()
  await click(p, 'tool-find_shift', 'run-tool'); await p.locator('.in-say', { hasText: '10 minutes earlier, at 08:50' }).waitFor()
  await click(p, 'raw-fields'); assert.match(await p.locator('#raw-fields').innerText(), /minutes_earlier\s+10/)
  await click(p, 'tool-read_coverage'); await p.selectOption('#tool-date', '2027-01-21'); await click(p, 'run-tool'); await p.locator('.in-say', { hasText: 'free on Jan 21' }).waitFor()
  await go(p, 'openings'); await click(p, 'find', 'review', 'allow', 'offer-530'); await go(p, 'agents')
  assert.equal(await p.locator('.in-row.in-open').count(), 1)
  await click(p, 'tool-read_ride_offer', 'run-tool'); await p.locator('.in-say', { hasText: 'arrives at 08:50' }).waitFor()
})
test('agents: a stand-in trace is shown in order, with its own times and nothing added', async () => {
  const p = await page('agents'); await p.evaluate(pretend); await p.locator('.in-trace').first().waitFor()
  const last = await p.locator('.in-trace').first().innerText(); assert.match(last, /and the scanner\?[\s\S]*Permission was not given[\s\S]*scans\.test was not contacted[\s\S]*nothing was contacted\.[\s\S]*3\.0 s/); assert.doesNotMatch(last, /Asked/)
  await p.locator('.in-older summary').click(); const first = await p.locator('.in-older .in-trace').innerText()
  assert.match(first, /can the ride come earlier[\s\S]*took the question[\s\S]*Ran read_case[\s\S]*12 ms[\s\S]*Asked Mobility Desk, with permission[\s\S]*3\.6 s[\s\S]*08:50\.[\s\S]*1 model call, 2\.5 s[\s\S]*9\.4 s/)
  assert.equal(await p.locator('.in-older .in-trace li').count(), 5)
})
test('testing: every check runs again in turn, and a scenario loads on the board', async () => {
  const p = await page('testing'); assert.equal(await p.locator('h1').innerText(), '22 of 22 checks pass')
  await p.evaluate(() => { globalThis.seen = []; new MutationObserver(() => { const t = document.querySelector('main h1')?.textContent; if (t && seen.at(-1) !== t) seen.push(t) }).observe(document.querySelector('main'), { subtree: true, childList: true, characterData: true }) })
  await click(p, 'run-all'); await p.locator('h1', { hasText: '22 of 22' }).waitFor(); await p.getByText('Run 2 finished').waitFor({ state: 'attached' })
  const seen = await p.evaluate(() => globalThis.seen); assert.ok(seen.length > 10, `saw ${seen.length} steps`); assert.equal(seen.at(-1), '22 of 22 checks pass')
  assert.equal(await p.locator('[id^=s-]').count(), 12)
  assert.match(await main(p), /Bilal says no and keeps January 21\.\s+Three people move, 28 days gained\. February 4/)
  await click(p, 's-noor'); await p.locator('h1', { hasText: 'What if? Three people could move' }).waitFor()
})
test('activity: grouped, searchable, and the export is exactly the log', async () => {
  const p = await page('openings'); await click(p, 'find', 'review', 'deny', 'review', 'allow', 'offer-531', 'offer-530', 'open-Bilal', 'decline', 'back-desk'); await go(p, 'activity')
  assert.deepEqual(await p.locator('.in-log h2').allInnerTexts(), ['Patient answers', 'Partner reply', 'Permission', 'Check'])
  const wait = p.waitForEvent('download'); await click(p, 'export-log'); const got = await wait, log = JSON.parse(readFileSync(await got.path(), 'utf8'))
  assert.equal(got.suggestedFilename(), 'thirdturn-activity.json'); assert.equal(log.length, await p.locator('.in-log details').count()); assert.deepEqual(log.map(e => e.n), log.map((_, i) => i + 1))
  assert.deepEqual(Object.keys(log[0]).sort(), ['at', 'consent', 'n', 'reason', 'result', 'rev', 'source', 'what'])
  const text = await main(p); for (const e of log) for (const k of ['what', 'source', 'consent', 'result']) assert.ok(text.includes(e[k]), `${k}: ${e[k]}`)
  await click(p, 'entry-2'); assert.match(await p.locator('#entry-2').innerText(), /Reason\s+Look for the smallest useful request/)
  await p.fill('#search-log', 'bilal'); assert.equal(await p.locator('.in-log details').count(), 1)
  await p.fill('#search-log', 'nothing like this'); await p.getByText('Nothing matches').waitFor(); await click(p, 'clear-log')
  await click(p, 'filter-Problems'); assert.equal(await p.locator('.in-log details').count(), 1)
  // Both ways out refused, as in a locked-down frame.
  await p.evaluate(() => { URL.createObjectURL = () => { throw new Error('blocked') }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } }) })
  await click(p, 'export-log'); assert.deepEqual(JSON.parse(await p.locator('.in-raw').inputValue()), log)
})
test('reports: the schedule shows who is left behind, and the recorded numbers match their source', async () => {
  const p = await page('reports'); assert.equal(await p.locator('h1').innerText(), 'Looking ahead helps four people instead of three')
  const rule = name => p.locator('.in-rule', { has: p.locator('h3', { hasText: name }) })
  await rule('First come').getByText('Only Jan 7 works for Mina, and it went to Bilal').waitFor(); await rule('Look ahead').getByText('4 of 4').waitFor()
  await click(p, 'move-1'); await rule('First come').getByText('Jan 7 goes to Bilal').waitFor(); await rule('Look ahead').getByText('Jan 7 goes to Mina').waitFor()
  await click(p, 'case-room'); await p.locator('h1', { hasText: 'Nobody can move' }).waitFor(); await click(p, 'case-trade'); await p.locator('h1', { hasText: 'more people, the simple rule gains more days' }).waitFor()
  const text = await main(p), s = evidence.summary, n = x => x.toLocaleString('en-US')
  for (const x of [n(evidence.instances), n(s.greedy.lowerCount), n(s.greedy.higherDays), ...Object.values(s).map(m => (m.totalEarlier / evidence.instances).toFixed(2)), 'not clinical results']) assert.ok(text.includes(x), x)
})
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem found by axe, ${look}`, async () => {
  const p = await page('openings', { reducedMotion: 'reduce' }), bad = []; await p.evaluate(l => { document.documentElement.dataset.look = l }, look); await p.evaluate(axe)
  await click(p, 'find', 'review', 'allow', 'offer-531')
  for (const v of views) {
    await go(p, v); if (v === 'agents') { await click(p, 'agent-mobility', 'run-tool', 'raw-fields'); await p.evaluate(pretend) }
    await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true })); await p.waitForTimeout(450)
    bad.push(...await p.evaluate(async v => (await window.axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(x => `${v} ${x.id}: ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`), v))
  }
  assert.deepEqual(bad, [])
})
test('nothing scrolls sideways at 360 pixels, and text is never under 13', async () => {
  const p = await page('openings', { viewport: { width: 360, height: 740 } }), bad = []; await click(p, 'find', 'review', 'allow', 'offer-531')
  for (const v of views) {
    await go(p, v); if (v === 'agents') { await click(p, 'tool-read_case', 'run-tool'); await p.evaluate(pretend) }
    await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true })); await p.waitForTimeout(300)
    bad.push(...await p.evaluate(v => {
      const out = [], over = document.documentElement.scrollWidth - innerWidth; if (over > 0) out.push(`${v} +${over}`)
      for (const e of document.querySelectorAll('main *')) if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13 && !e.closest('.chip, .seg small')) out.push(`${v} small text: ${e.textContent.slice(0, 30)}`)
      for (const e of document.querySelectorAll('main .in-sched em>span')) if (e.scrollWidth > e.clientWidth + 1) out.push(`${v} clipped: ${e.textContent}`)
      return out }, v))
  }
  assert.deepEqual(bad, [])
})
test('no page errors', () => assert.deepEqual(errors, []))
})
