// The same-day case, from the offline page. No server and no network. DEMO_FILE can point at another build.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { after, before, describe, it as test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const file = process.env.DEMO_FILE ? resolve(process.env.DEMO_FILE) : fileURLToPath(new URL('../apps/clinic/dist/index.html', import.meta.url))
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), errors = []
let browser
before(async () => { browser = await chromium.launch({ channel: 'chrome' }) }); after(async () => { await browser?.close() })
const open = async (width = 1440, height = 900) => {
  const p = await browser.newPage({ viewport: { width, height } }); p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message))
  await p.goto(pathToFileURL(file).href + '#/sameday'); await title(p, 'four weeks sooner'); return p
}
const title = (p, text) => p.locator('h1', { hasText: text }).waitFor()
const press = async (p, ...ids) => { for (const id of ids) await p.click('#sd-' + id) }
const option = (p, id, text) => p.locator('#sd-pick-' + id, { hasText: text }).waitFor()
const shuttle = (p, minutes) => p.fill('#sd-arrive', String(minutes))

describe('same day', { concurrency: 3 }, () => {
test('both options, and what each asks of other people', async () => {
  const p = await open()
  await press(p, 'pick-shuttle'); await title(p, 'Free, but two other people have to move')
  await option(p, 'shuttle', 'Bilal 09:30 to 09:00, Jo 10:00 to 09:30'); await option(p, 'shuttle', 'scan at 10:00')
  await press(p, 'pick-paid'); await title(p, 'CAD 18, and nobody else has to move'); await option(p, 'paid', 'scan at 09:00')
  await p.locator('.sd-ask', { hasText: 'costs you CAD 18' }).waitFor()
})
test('after Jo says no, 09:20 works and 09:21 does not', async () => {
  const p = await open()
  await press(p, 'pick-shuttle', 'yes', 'yes'); await p.locator('h2', { hasText: 'Ask Jo' }).waitFor()
  assert.doesNotMatch(await p.locator('.sd-ask').innerText(), /Mina|Bilal/)
  await press(p, 'no'); await title(p, 'Usual shuttle does not work now'); await option(p, 'shuttle', 'arrive by 09:20')
  await shuttle(p, 560); await title(p, 'Free, but one other person has to move'); await option(p, 'shuttle', '1 other person moves: Bilal 09:30 to 09:00')
  await press(p, 'later'); await title(p, 'does not work now'); await p.locator('.panel', { hasText: '09:21, 1 minute too late' }).waitFor()
  await press(p, 'earlier'); await title(p, 'one other person')
})
test('the three guardrails all keep February 4', async () => {
  const p = await open()
  await press(p, 'pay-0'); await option(p, 'paid', 'More than Mina would pay'); await option(p, 'shuttle', 'Works if all three say yes')
  await press(p, 'pay-ask', 'finish-780'); await title(p, 'Mina keeps February 4'); for (const o of ['shuttle', 'paid']) await option(p, o, 'No way home')
  for (const c of ['late', 'budget', 'finish']) {
    await press(p, 'case-' + c); await title(p, 'Mina keeps February 4'); assert.equal(await p.locator('.sd-options .bad').count(), 2); assert.equal(await p.locator('#sd-yes, #sd-confirm').count(), 0)
  }
  await press(p, 'reset'); await title(p, 'four weeks sooner')
})
test('keyboard only, one question at a time, one receipt', async () => {
  const p = await open(), enter = async id => { await p.focus('#sd-' + id); await p.keyboard.press('Enter') }
  await enter('start')
  for (const who of ['Mina', 'Bilal', 'Jo']) { await p.locator('h2', { hasText: 'Ask ' + who }).waitFor(); assert.equal(await p.locator('#sd-confirm').count(), 0); await enter('yes') }
  await title(p, 'Everyone affected said yes'); await enter('confirm'); await title(p, 'Mina’s visit moved to January 7')
  assert.equal(await p.locator('#sd-receipt').count(), 1); const text = await p.locator('#sd-receipt').innerText()
  for (const t of ['SD-0107-A', 'scan 10:00', '09:30 to 09:00', '10:00 to 09:30', 'CAD 0']) assert.ok(text.includes(t), t)
  assert.equal(await p.isDisabled('#sd-pick-paid'), true); assert.equal(await p.locator('#sd-confirm').count(), 0)
  await enter('reset'); await title(p, 'four weeks sooner'); assert.equal(await p.locator('#sd-receipt').count(), 0)
})
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem found by axe, ${look}`, async () => {
  const p = await open(), bad = []
  await p.evaluate(l => { document.documentElement.dataset.look = l }, look); await p.evaluate(axe)
  const audit = async where => {
    await p.waitForTimeout(550)
    bad.push(...await p.evaluate(async w => (await window.axe.run('main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${w} ${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`), where))
  }
  await audit('start'); await press(p, 'pick-shuttle'); await audit('asking'); await press(p, 'case-late'); await audit('late'); await press(p, 'case-finish'); await audit('finish')
  await press(p, 'reset', 'pick-paid', 'yes'); await audit('ready'); await press(p, 'confirm'); await audit('receipt')
  assert.deepEqual(bad, [])
})
test('nothing scrolls sideways at 360 pixels', async () => {
  const p = await open(360, 740), wide = [], measure = async w => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) wide.push(`${w} +${x}`) }
  await measure('start')
  for (const id of ['pick-shuttle', 'yes', 'no', 'case-late', 'case-finish', 'reset', 'pick-paid', 'yes', 'confirm']) { await press(p, id); await measure(id) }
  assert.deepEqual(wide, [])
})
test('nothing on the timeline is cut off at 1180 pixels', async () => {
  const p = await open(1180, 760); await press(p, 'pick-shuttle')
  assert.ok(await p.locator('.sd-scroll').evaluate(e => e.scrollWidth <= e.clientWidth))
})
})
test('no page errors', () => assert.deepEqual(errors, []))
