// The guided demo: what it says, what it points at, and what it may never press by itself.
import assert from 'node:assert/strict'
import { after, before, describe, it as test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { click, heading, open, origins, pair, person } from './helpers.mjs'

const file = 'file://' + (process.env.DEMO_FILE ?? fileURLToPath(new URL('../apps/clinic/dist/index.html', import.meta.url)))
let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const says = p => p.locator('.tr-text b').innerText()
/** The id of the control under the pointer. */
const pointed = p => p.evaluate(() => { const r = document.querySelector('.tr-spot[data-on=true]')?.getBoundingClientRect(); if (!r) return null; const under = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find(e => e.closest('button')); return under?.closest('button').id ?? null })
const points = async (p, id) => { for (let i = 0; i < 50; i++) { if (await pointed(p) === id) return; await p.waitForTimeout(100) } assert.equal(await pointed(p), id) }

describe('guided demo', { concurrency: 4 }, () => {
test('plays the whole story by itself, once', { timeout: 60_000 }, async () => {
  const p = await person(sys.browser, errors); await p.clock.install(); await p.goto(file + '#/openings'); await p.clock.runFor(500); await click(p, 'guide-play')
  const seen = []; for (let i = 0; i < 260 && !/^Done/.test(seen.at(-1) ?? ''); i++) { await p.clock.runFor(500); const t = await says(p); if (t !== seen.at(-1)) seen.push(t) }
  assert.equal(seen.at(-1), 'Done. Three people come sooner, 28 days of waiting gone', seen.join(' > '))
  for (const t of ['One minute late, and still nobody', 'Now you are Bilal', 'Bilal stays put, and three still move', 'Everyone said yes']) assert.ok(seen.includes(t), t)
  assert.match(await p.locator('.receipt').innerText(), /Applied\s+1 time/)
})
for (const [name, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) test(`"Click here" is always on the next control, ${name}`, { timeout: 60_000 }, async () => {
  const p = await person(sys.browser, errors, size); await p.goto(file); await click(p, 'launch'); await p.locator('.tr-story[open]').waitFor(); await click(p, 'story-guide')
  for (const id of ['find', 'review', 'allow', 'offer-531', 'offer-530', 'open-Bilal', 'decline', 'next-desk', 'ask-next', 'accept', 'next-person', 'accept', 'next-person', 'accept', 'next-desk', 'confirm', 'again']) { await points(p, id); await click(p, id) }
  assert.match(await says(p), /^Done\. Three people/); await click(p, 'try-sameday', 'guide-back'); await heading(p, 'Three people. Twenty-eight fewer days')
  await click(p, 'guide-close'); assert.equal(await p.locator('.tr-dock').count(), 0); await p.reload(); assert.equal(await p.locator('.tr-dock').count(), 0, 'it stays hidden')
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
})
test('live, it never gives permission or answers for the ride desk', { timeout: 60_000 }, async () => {
  const p = await person(sys.browser, errors), other = await person(sys.browser, errors); await p.clock.install(); await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open'); await click(p, 'guide-play')
  const until = async re => { for (let i = 0; i < 240 && !re.test(await says(p)); i++) { await p.clock.runFor(500); await p.waitForTimeout(40) } assert.match(await says(p), re) }
  await until(/^Nothing leaves the clinic/); await p.clock.runFor(30_000); assert.match(await says(p), /^Nothing leaves the clinic/)
  assert.match(await p.locator('.tr-text').innerText(), /Permission is yours to give/)
  assert.equal(await p.evaluate(async () => (await (await fetch('/api/room')).json()).room.contacts), 0); assert.deepEqual(p.partnerRequests, [])
  await click(p, 'allow'); await until(/^The ride desk is a separate website/); await p.clock.runFor(20_000); assert.match(await p.locator('.tr-text').innerText(), /this step is yours/)
  await pair(p, other); await click(other, 'offer-530'); await until(/^(It fits|Now you are Bilal)/); assert.deepEqual(errors, [])
})
})
