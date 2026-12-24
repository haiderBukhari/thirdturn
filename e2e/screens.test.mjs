import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { after, before, describe, it as test } from 'node:test'
import { click, desk, heading, open, origins, pair, person } from './helpers.mjs'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const views = ['openings', 'people', 'partners', 'activity', 'sameday', 'region', 'agents', 'testing', 'reports']
/** The runtime's own panel is vendored unchanged, so only our markup is judged here. */
const audit = async (page, where) => {
  // Fades end first, so colors are measured as people read them.
  await page.waitForTimeout(120); await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 4000 }); await page.waitForTimeout(250)
  await page.evaluate(axe)
  const bad = await page.evaluate(async () => (await window.axe.run({ exclude: ['#agent-app'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`))
  return bad.map(b => `${where} ${b}`)
}
describe('screens', { concurrency: 4 }, () => {
for (const look of ['light', 'dark']) test(`no WCAG A or AA problem found by axe, ${look}`, { timeout: 60_000 }, async () => {
  const staff = await person(sys.browser, errors, undefined), other = await person(sys.browser, errors, { width: 390, height: 844 }), bad = []
  for (const p of [staff, other]) await p.context().addInitScript(l => { const set = () => { if (document.documentElement) document.documentElement.dataset.look = l }; set(); addEventListener('DOMContentLoaded', set); try { localStorage.setItem('tt-look', l) } catch {} }, look)
  await staff.goto(origins.clinic + '/app'); await heading(staff, 'January 7 is open')
  for (const v of views) { if (!await staff.locator('#view-' + v).count()) await click(staff, 'advanced'); await click(staff, 'view-' + v); bad.push(...await audit(staff, v)) }
  await click(staff, 'view-openings'); await desk(staff); await pair(staff, other); bad.push(...await audit(staff, 'pairing'), ...await audit(other, 'dispatcher'))
  await click(other, 'offer-530'); await heading(staff, 'Four people'); bad.push(...await audit(staff, 'voting'))
  await click(staff, 'open-Mina'); await heading(staff, 'Would you like'); bad.push(...await audit(staff, 'patient'))
  await click(staff, 'back-desk', 'open-conditions'); bad.push(...await audit(staff, 'conditions'))
  await click(staff, 'close-drawer', 'ask'); bad.push(...await audit(staff, 'assistant'))
  // The technical trace is the runtime's own markup in our colors. Every text in it must be readable.
  await staff.locator('#ask-more > summary').click(); await staff.locator('#agent-app .ns-devtoggle').click(); await staff.locator('#agent-app .ns-dev').waitFor(); await staff.waitForTimeout(300)
  bad.push(...await staff.evaluate(async () => (await window.axe.run('#agent-app .ns-dev', { runOnly: ['color-contrast'] })).violations.flatMap(v => v.nodes.map(n => `trace ${n.target} ${n.any[0]?.message}`))))
  for (const s of ['mobility', 'imaging', 'language']) { await other.goto(origins[s]); await other.locator('h1').waitFor(); bad.push(...await audit(other, s)) }
  assert.deepEqual(bad, [])
})
test('nothing scrolls sideways at 360 pixels', { timeout: 60_000 }, async () => {
  const p = await person(sys.browser, errors, { width: 360, height: 740 }), wide = []
  const measure = async w => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) wide.push(`${w} +${x}`) }
  await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open')
  for (const v of views) { await click(p, 'menu'); if (!await p.locator('#view-' + v).count()) await click(p, 'advanced'); await click(p, 'view-' + v); await p.waitForTimeout(150); await measure(v) }
  await click(p, 'menu', 'view-openings'); await desk(p); await click(p, 'make-code'); await p.locator('.qr').waitFor(); await measure('pairing')
  await click(p, 'ask'); await p.waitForTimeout(200); await measure('assistant')
  for (const s of ['mobility', 'imaging', 'language']) { await p.goto(origins[s]); await measure(s); await p.goto(origins[s] + '/join'); await measure(s + ' join') }
  assert.deepEqual(wide, [])
})
test('keyboard only, with reduced motion', { timeout: 60_000 }, async () => {
  const p = await person(sys.browser, errors, undefined, { reducedMotion: 'reduce' })
  await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open')
  const reach = async id => { for (let i = 0; i < 60; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement?.id) === id) return p.keyboard.press('Enter') } assert.fail(`Tab never reached ${id}`) }
  await reach('find'); await heading(p, 'would unlock'); await reach('review'); await p.locator('h2', { hasText: 'Contact the mobility desk' }).waitFor()
  await reach('allow'); await heading(p, 'The question is with the dispatcher')
  await reach('ask'); await p.locator('#assistant').waitFor(); await p.keyboard.press('Escape'); assert.equal(await p.locator('#assistant').isVisible(), false)
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'ask'); assert.deepEqual(errors, [])
})
})
