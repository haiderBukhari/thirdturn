// People, partners, the dispatcher's reply and the patient's page, in the offline file. No server and no network.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { after, before, describe, it as test } from 'node:test'
import { chromium } from 'playwright-core'

const file = process.env.DEMO_FILE ? new URL(process.env.DEMO_FILE, 'file:///') : new URL('../apps/clinic/dist/index.html', import.meta.url)
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), errors = []
let browser
before(async () => { browser = await chromium.launch({ channel: 'chrome' }) }); after(() => browser.close())

const click = async (p, ...ids) => { for (const id of ids) await p.click('#' + id) }
const heading = (p, text) => p.locator('h1', { hasText: text }).waitFor()
const text = (p, selector) => p.locator(selector).innerText()
const offer = ['find', 'review', 'allow', 'offer-530']
/** Opens the file with the guided demo hidden, so only these screens are judged. */
async function visit(steps = [], { width = 1440, height = 900, look = 'light', hash = '#/openings' } = {}) {
  const p = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage()
  p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(e.message))
  await p.addInitScript(l => { localStorage.setItem('tt-guide', 'off'); if (l === 'dark') localStorage.setItem('tt-look', l) }, look)
  await p.goto(file.href + hash); await p.locator('h1').waitFor(); await click(p, ...steps)
  return p
}
const go = async (p, view) => { if (await p.locator('#menu').isVisible()) await click(p, 'menu'); await click(p, 'view-' + view) }

describe('people, partners and patients, offline', { concurrency: 4 }, () => {
test('every state of the patient page, without another name or a count', { timeout: 25_000 }, async () => {
  const p = await visit([], { width: 390, height: 844, hash: '#/patient/mina' })
  const only = async state => assert.ok(!/Bilal|\bJo\b|Noor|\d of \d/.test(await text(p, 'main')), `${state}: ${await text(p, 'main')}`)
  await heading(p, 'Your visit is on January 14'); assert.equal(await p.locator('#accept, #decline').count(), 0); await only('no question')
  await click(p, 'back-desk', ...offer, 'open-Mina'); await heading(p, 'Would you like to come on January 7'); await only('offered')
  const [a, b] = await p.evaluate(() => ['accept', 'decline'].map(id => { const e = document.getElementById(id), s = getComputedStyle(e), r = e.getBoundingClientRect(); return [s.backgroundColor, s.borderColor, s.fontSize, Math.round(r.width), Math.round(r.height)].join() }))
  assert.equal(a, b, 'both answers look the same'); assert.match(await text(p, 'main'), /Travel[\s\S]+Support[\s\S]+No added cost/)
  await click(p, 'accept'); await heading(p, 'You said yes to January 7'); assert.match(await text(p, 'main'), /still booked for January 14/); await only('waiting')
  await click(p, 'as-Bilal', 'decline'); await heading(p, 'Your visit is on January 21'); assert.match(await text(p, 'main'), /You kept your date/)
  await click(p, 'as-Mina'); await heading(p, 'Would you like'); assert.match(await text(p, 'main'), /Something changed after you answered/); await only('changed')
  await click(p, 'accept', 'next-person', 'accept', 'next-person', 'accept', 'next-desk', 'confirm'); await heading(p, 'Three people. Twenty-eight')
  await p.evaluate(() => { location.hash = '#/patient/mina' }); await heading(p, 'You are booked for January 7'); await only('booked')
  const q = await visit(['open-conditions'], { width: 390, height: 844 }); await q.selectOption('#c-cut', 'Mina')
  await q.evaluate(() => { location.hash = '#/patient/mina' }); await heading(q, 'The clinic needs to talk to you'); assert.match(await text(q, 'main'), /do not need to do anything/)
})
test('a patient corrects a detail: one date goes, another is offered, and staff sort out the rest', { timeout: 40_000 }, async () => {
  const p = await visit([...offer, 'open-Noor'], { width: 390, height: 844 }); await heading(p, 'Would you like to come on January 28')
  await p.locator('#correct > summary').focus(); await p.keyboard.press('Enter'); await p.locator('#fix-date').focus(); await p.keyboard.press('Enter')
  await heading(p, 'Would you like to come on January 21'); assert.match(await text(p, 'main'), /January 28 is off the list/); assert.ok(!/Mina|Bilal|\bJo\b/.test(await text(p, 'main')))
  await click(p, 'as-Bilal'); await p.locator('#correct > summary').click(); assert.equal(await p.locator('#fix-support').count(), 0, 'only people with support can correct it')
  await click(p, 'as-Mina'); await p.locator('#correct > summary').click(); await click(p, 'fix-travel'); await heading(p, 'Your visit is on January 14'); assert.match(await text(p, 'main'), /will check the travel for January 7/)
  await click(p, 'next-desk'); await heading(p, 'Mina asked for a check first'); assert.match(await text(p, '.panel'), /Noor cannot come on Jan 28|Check Mina’s travel/)
  await click(p, 'settle-Mina'); await heading(p, 'Three people could come earlier'); assert.match(await text(p, '.panel'), /Noor cannot come on Jan 28/); assert.equal(await p.locator('#settle-Noor').count(), 0, 'staff cannot lift a date the patient ruled out')
  await go(p, 'activity'); assert.match(await text(p, 'main'), /Marked Mina’s travel for Jan 7 as sorted/)
})
test('people: dates, answers and the next click while people are voting', { timeout: 20_000 }, async () => {
  const p = await visit(offer); await go(p, 'people'); await heading(p, 'People on this chain')
  assert.match(await p.locator('#row-Jo').textContent(), /Booked Jan 28\. Cleared for Jan 14 or Jan 21\. Proposed Jan 21, 7 days sooner\..*Not answered/)
  assert.match(await text(p, 'main'), /0 of 4 answered yes/); await click(p, 'open-private'); await heading(p, 'Would you like to come on January 7'); await click(p, 'accept', 'back-desk')
  await go(p, 'people'); assert.match(await p.locator('#row-Mina').textContent(), /Said yes/); assert.equal(await text(p, '#open-private'), 'Open Bilal’s view')
  await click(p, 'open-private', 'decline', 'back-desk'); await go(p, 'people')
  await click(p, 'row-Bilal'); assert.match(await text(p, '.panel'), /Bilal said no and keeps Jan 21/); assert.match(await p.locator('#row-Mina').textContent(), /Ask again/)
  await p.focus('#row-Jo'); await p.keyboard.press('Enter'); assert.match(await text(p, '.panel'), /Jan 28 to Jan 14, 14 days sooner/)
})
test('partners: a refusal sends nothing, a yes sends one question, replies are kept', { timeout: 20_000 }, async () => {
  const p = await visit(); await go(p, 'partners'); assert.match(await text(p, '#desk-mobility'), /Not asked yet/); assert.match(await text(p, 'main'), /Simulated on this page/)
  await click(p, 'review-ride', 'deny'); await go(p, 'partners')
  assert.match(await text(p, '#desk-mobility'), /Refused[\s\S]+Nothing/); assert.match(await text(p, '.panel'), /Nothing was sent/); assert.equal(await p.locator('#offer-531').count(), 0)
  await click(p, 'review-ride', 'allow'); await go(p, 'partners'); assert.match(await text(p, '#desk-mobility'), /Allowed[\s\S]+One question[\s\S]+Waiting for a reply/)
  await p.locator('summary', { hasText: 'Show the exact message' }).click()
  const sent = JSON.parse(await text(p, '.ca-pre')); assert.deepEqual(Object.keys(sent).sort(), ['accessible', 'arriveBy', 'from', 'maxFareCADCents', 'returnFrom', 'scenario', 'serviceDate', 'to', 'version', 'zone'])
  // The clock redraws this page every second. A button that is rebuilt each time would lose clicks.
  const button = await p.$('#offer-531'); await p.waitForTimeout(2500); assert.ok(await button.evaluate(e => e.isConnected && e === document.getElementById('offer-531')), 'the same button is still there')
  await click(p, 'offer-531'); assert.match(await text(p, '#desk-mobility'), /Ride offer for 08:51/); assert.match(await text(p, '.dispatch'), /The clinic has your offer: 08:51[\s\S]+Offer open for \d+:\d\d/)
  await click(p, 'offer-none'); assert.match(await text(p, '.dispatch'), /no earlier ride/); await click(p, 'offer-530'); assert.match(await text(p, '#desk-mobility'), /Ride offer for 08:50/)
  assert.equal(await p.locator('.ca-back li').count(), 3)
  for (const d of ['imaging', 'language']) { await click(p, 'desk-' + d); assert.match(await text(p, 'main'), /nobody was asked/) }
})
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem, and no sideways scroll at 360 pixels, ${look}`, { timeout: 25_000 }, async () => {
  const bad = []
  const audit = async (p, where) => {
    await p.waitForTimeout(250); await p.evaluate(axe)
    bad.push(...(await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`))).map(v => `${where} ${v}`))
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) bad.push(`${where} is ${over}px too wide`)
  }
  await Promise.all([{ width: 1440, height: 900 }, { width: 360, height: 740 }].map(async size => {
    const p = await visit([], { ...size, look }), at = w => `${w} ${size.width}`
    for (const v of ['people', 'partners']) { await go(p, v); await audit(p, at(v)) }
    await click(p, 'desk-imaging'); await audit(p, at('imaging')); await go(p, 'openings'); await click(p, ...offer)
    await go(p, 'partners'); await audit(p, at('replied')); await go(p, 'people'); await audit(p, at('voting'))
    await click(p, 'open-private'); await audit(p, at('offered')); await click(p, 'accept'); await audit(p, at('waiting')); await click(p, 'as-Bilal', 'decline'); await audit(p, at('kept')); await click(p, 'as-Mina'); await audit(p, at('changed'))
  }))
  assert.deepEqual(bad, []); assert.deepEqual(errors, [])
})
})
