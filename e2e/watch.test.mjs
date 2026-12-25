import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { click, desk, heading, open, origins, pair, person, standIn } from './helpers.mjs'

let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const file = new URL('../apps/clinic/dist/index.html', import.meta.url).href
const visitor = async size => { const p = await person(sys.browser, errors, size); await p.addInitScript(() => { try { localStorage.setItem('tt-guide', 'off') } catch {} }); return p }
const count = async (p, kind) => Number((await p.locator(`#kind-${kind} small`).innerText()))

describe('the live agent view', { concurrency: 3 }, () => {
test('shows only what ran: people, calculations and requests with real times, then the AI once it is asked', { timeout: 60_000 }, async () => {
  const staff = await visitor(), ride = await visitor({ width: 390, height: 844 }); await standIn(staff)
  await staff.goto(origins.clinic + '/app'); await heading(staff, 'January 7 is open'); await click(staff, 'mode-agents'); await heading(staff, 'Live agent view')
  assert.equal(await count(staff, 'request'), 0); assert.equal(await count(staff, 'model'), 0); assert.ok(await count(staff, 'calculation') >= 1)
  await click(staff, 'kind-model'); assert.match(await staff.locator('main').innerText(), /No AI has run yet/)
  await click(staff, 'mode-clinic'); await desk(staff); await pair(staff, ride); await click(ride, 'offer-530'); await heading(staff, 'Four people')
  await click(staff, 'mode-split'); await staff.locator('.ob-dock .ob-row', { hasText: 'Read the mobility site at its source' }).first().waitFor(); await heading(staff, 'Four people')
  await click(staff, 'mode-agents'); await staff.locator('.ob-row', { hasText: 'Sent one question to the mobility site' }).locator('summary').click()
  const sent = await staff.locator('.ob-row[open]').innerText()
  assert.match(sent, /signature only our own servers[\s\S]*Patient names, medical information[\s\S]*Took[\s\S]*ms[\s\S]*"arriveBy": "08:50"/); assert.ok(!/Mina|Bilal|Noor/.test(sent))
  const everything = await staff.locator('.ob-list').innerText(), code = await staff.evaluate(() => JSON.stringify([...document.querySelectorAll('.ob-io pre')].map(e => e.textContent)))
  assert.match(everything, /Ran the partner’s own read tool on its site/); assert.ok(!/token|joinAt|#[\w-]{20}/.test(code), 'no code or link is copied')
  await click(staff, 'ask'); await staff.locator('.ask-ideas button', { hasText: 'Who still has to answer?' }).waitFor()
  await staff.fill('#ns-input', 'What is in the way?'); await click(staff, 'ns-send')
  await staff.locator('.ns-consent button', { hasText: /allow/i }).first().click(); await staff.locator('.ask-sources').waitFor()
  assert.match(await staff.locator('.ask-sources').innerText(), /Based on\s+Schedule revision \d+/); assert.ok(await count(staff, 'model') >= 2); assert.ok(await count(staff, 'agent') >= 2)
  await staff.locator('.ask-sources button').first().click(); await heading(staff, 'Four people')
})
test('the feed fits a phone and has no accessibility problem', { timeout: 40_000 }, async () => {
  const { readFileSync } = await import('node:fs'), axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
  for (const size of [{ width: 360, height: 780 }, { width: 1280, height: 800 }]) for (const mode of ['agents', 'split']) {
    const p = await visitor(size); await p.goto(file + '#/openings'); await click(p, 'find', 'mode-' + mode); await p.locator('.ob-row summary').first().click(); await p.waitForTimeout(400); await p.evaluate(axe)
    const bad = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`))
    assert.deepEqual(bad, [], `${mode} at ${size.width}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${mode} at ${size.width} is too wide`)
  }
  assert.deepEqual(errors, [])
})
})
