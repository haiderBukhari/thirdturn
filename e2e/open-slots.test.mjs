import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { click, heading, open, origins, person } from './helpers.mjs'
import { planChain } from '../ThirdTurn-Open-Slots/open-slots.mjs'

let sys; const errors = [], axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const visit = async size => { const p = await person(sys.browser, errors, size); p.asked = []; p.on('request', r => { if (/\/api\//.test(r.url())) p.asked.push(r.url()) }); await p.goto(origins.clinic + '/open-slots'); await heading(p, 'Open Slots'); return p }
const result = p => p.locator('.os-result').innerText()

describe('the Open Slots page', { concurrency: 3 }, () => {
test('plans again on every change, and shows what the library returns', { timeout: 40_000 }, async () => {
  const p = await visit(); assert.match(await result(p), /Three people come earlier\. 28 days gained together\. Feb 4 is open/)
  await click(p, 'no-2'); assert.match(await result(p), /Four people come earlier/); await click(p, 'no-1'); assert.match(await result(p), /Nobody can move/); await click(p, 'may-3-0', 'may-3-2', 'may-3-2'); assert.match(await result(p), /Two people come earlier/)
  const said = JSON.parse(await p.locator('#answer').innerText()), want = planChain({ days: [0, 7, 14, 21, 28], earlier: [[0], [1], [0, 1, 2], [2, 3]], declined: [1] }); assert.deepEqual(said, want)
  assert.match(await p.locator('#call').innerText(), /declined: \[1\]/); await click(p, 'add'); assert.equal(await p.locator('tbody tr').count(), 5); await click(p, 'drop'); assert.equal(await p.locator('tbody tr').count(), 4)
  for (const [k, words] of [['interviews', /Four people come earlier\. 16 days/], ['repairs', /Three people come earlier\. 7 days/]]) { await click(p, 'sample-' + k); assert.match(await result(p), words) }
  await click(p, 'measure'); assert.equal(await p.locator('.os-speed dd').count(), 4); assert.deepEqual(p.asked, [], 'no table leaves the page')
})
test('a pasted table is planned, a wrong one names the line, and a long one still works', { timeout: 40_000 }, async () => {
  const p = await visit(); await p.fill('#csv', 'date,label,earlier\n2027-05-01,,\n2027-05-03,"Van, blue",2027-05-01\n'); await click(p, 'use-csv'); assert.match(await result(p), /One person comes earlier\. 2 days/); await p.getByRole('rowheader', { name: 'Van, blue' }).waitFor()
  await p.fill('#csv', 'date,label,earlier\n2027-05-01,,\n2027-05-03,Van,2027-05-09\n'); await click(p, 'use-csv'); assert.match(await p.locator('.os-wrong').innerText(), /Line 3: 2027-05-09 is not a date in this table/); assert.match(await result(p), /One person/, 'the last good plan stays')
  const day = i => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
  await p.setInputFiles('#file', { name: 'long.csv', mimeType: 'text/csv', buffer: Buffer.from('date,label,earlier\n' + day(0) + ',,\n' + Array.from({ length: 300 }, (_, i) => `${day(i + 1)},P${i + 1},${day(i)}`).join('\n')) })
  await p.locator('.os-list li').first().waitFor(); assert.match(await result(p), /300 people come earlier\. 300 days/)
})
test('it fits a phone and has no accessibility problem', { timeout: 40_000 }, async () => {
  for (const size of [{ width: 360, height: 780 }, { width: 1280, height: 800 }]) {
    const p = await visit(size); await p.evaluate(axe)
    const bad = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`))
    assert.deepEqual(bad, [], String(size.width)); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${size.width} is too wide`)
  }
  assert.deepEqual(errors, [])
})
})
