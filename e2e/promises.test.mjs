import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { click, desk, heading, open, origins, pair, person } from './helpers.mjs'

let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const file = new URL('../apps/clinic/dist/index.html', import.meta.url).href
/** Someone who has already hidden the guide. */
const visitor = async size => { const p = await person(sys.browser, errors, size); await p.addInitScript(() => { try { localStorage.setItem('tt-guide', 'off') } catch {} }); return p }
const all = async p => { for (const n of ['Mina', 'Bilal', 'Jo', 'Noor']) { await click(p, 'open-' + n, 'accept'); await heading(p, 'You said yes'); await click(p, 'back-desk') } }
const body = p => p.locator('main').innerText()

describe('promises between sites', { concurrency: 3 }, () => {
test('live: the ride is withdrawn after the receipt, staff and Mina are told, and it is reserved again', { timeout: 60_000 }, async () => {
  const staff = await visitor(), ride = await visitor({ width: 390, height: 844 })
  await staff.goto(origins.clinic + '/app')
  await desk(staff); await pair(staff, ride); await click(ride, 'offer-530'); await heading(staff, 'Four people could come earlier'); await all(staff)
  await click(staff, 'confirm'); await heading(staff, 'Four people. Twenty-eight fewer days'); assert.match(await staff.locator('#held-mobility').innerText(), /RIDE-\w+[\s\S]*Reserved/)
  const receipt = await staff.locator('.rc-table').innerText()
  await heading(ride, 'This ride is reserved'); assert.equal(await ride.locator('#offer-none').count(), 0, 'one press cannot take a promise back')
  await click(ride, 'withdraw', 'withdraw-yes'); await heading(ride, 'Can Route A arrive earlier')
  await heading(staff, 'ride was cancelled'); assert.match(await body(staff), /date has not changed/); assert.equal(await staff.locator('.rc-table').innerText(), receipt); assert.equal(await staff.locator('#rebook').count(), 0)
  await staff.evaluate(() => { location.hash = '#/patient/mina' }); await staff.locator('#patient-alert').waitFor(); await heading(staff, 'You are booked for January 7'); await click(staff, 'back-desk')
  await click(ride, 'offer-530'); await click(staff, 'rebook'); await heading(staff, 'Four people. Twenty-eight fewer days'); await heading(ride, 'This ride is reserved')
})
test('live: the scanner fails, staff compare the ways out, everybody is asked again', { timeout: 60_000 }, async () => {
  const staff = await visitor(), ride = await visitor(), scan = await visitor()
  await staff.goto(origins.clinic + '/app')
  await desk(staff); await pair(staff, ride); await click(ride, 'offer-530'); await heading(staff, 'Four people'); await click(staff, 'open-Mina', 'accept', 'back-desk')
  await click(staff, 'view-partners', 'desk-imaging', 'allow-imaging'); await staff.locator('#open-imaging').waitFor()
  const invite = await staff.evaluate(async () => { const g = (await (await fetch('/api/room')).json()).generation; return (await (await fetch('/api/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ generation: g, partner: 'imaging' }) })).json()).url })
  await scan.goto(invite); await heading(scan, 'Is the scanner available'); await click(scan, 'S7-off'); await click(staff, 'view-openings')
  await heading(staff, 'The scanner is offline'); assert.match(await staff.locator('#plan-backup').innerText(), /4 people, 28 days/); assert.equal(await staff.locator('#plan-ride').isDisabled(), true)
  await click(staff, 'ask-backup'); assert.match(await body(staff), /Never sent/); await click(staff, 'allow-backup', 'use-backup')
  await heading(staff, 'Four people could come earlier'); assert.match(await staff.locator('.votes').innerText(), /Mina[\s\S]*Ask again/); await scan.locator('#S8-on').waitFor()
})
test('offline: the same rules with the partners played on the page', { timeout: 60_000 }, async () => {
  const p = await visitor(); await p.goto(file + '#/openings')
  await click(p, 'find'); assert.equal(await p.locator('.slot .maybe').count(), 5); assert.match(await body(p), /Preview available, awaiting partner/)
  await click(p, 'review', 'allow', 'offer-530'); await heading(p, 'Four people'); await all(p); assert.match(await body(p), /4 of 4 approvals received/)
  await click(p, 'confirm', 'toggle-phone', 'withdraw', 'withdraw-yes'); await heading(p, 'ride was cancelled'); await click(p, 'offer-530', 'rebook'); await heading(p, 'Four people. Twenty-eight')
  await click(p, 'reset', 'find', 'review', 'allow', 'offer-530', 'open-conditions'); await p.locator('label[for=c-scan]').click(); await click(p, 'close-drawer', 'ask-backup', 'deny-backup'); await click(p, 'plan-keep', 'keep-all'); await heading(p, 'January 7 is open')
  assert.deepEqual(errors, [])
})
})
