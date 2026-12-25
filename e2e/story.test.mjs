import assert from 'node:assert/strict'
import { after, before, describe, it as test } from 'node:test'
import { click, desk, heading, open, origins, pair, person, standIn } from './helpers.mjs'

let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })

describe('live system', { concurrency: 2 }, () => {
test('three people, three browsers: refusal, 08:51, 08:50, a decline, separate answers, one receipt', { timeout: 60_000 }, async () => {
  const staff = await person(sys.browser, errors), dispatcher = await person(sys.browser, errors, { width: 390, height: 844 }), patient = await person(sys.browser, errors, { width: 390, height: 844 })
  await staff.goto(origins.clinic + '/app')
  await click(staff, 'find', 'review', 'deny'); await heading(staff, 'would unlock four')
  assert.deepEqual(staff.partnerRequests, [], 'a refusal contacts nobody')
  await click(staff, 'review', 'allow'); await pair(staff, dispatcher)
  assert.equal(new URL(dispatcher.url()).hash, '')
  await click(dispatcher, 'offer-531'); await heading(staff, 'One minute late')
  await click(dispatcher, 'offer-530'); await heading(staff, 'Four people could come earlier')
  assert.ok(staff.partnerRequests.every(u => u.startsWith(origins.mobility + '/')), 'only the allowed partner was contacted')
  // Mina opens her own private link in her own browser. It is not the staff session.
  const link = await staff.evaluate(async () => { const { generation } = await (await fetch('/api/room')).json(); return (await (await fetch('/api/patient-links', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ generation }) })).json()).links.Mina })
  await patient.goto(`${origins.clinic}/patient#${link}`); await heading(patient, 'Would you like to come on January 7')
  assert.equal(patient.url(), origins.clinic + '/patient', 'the private value leaves the address bar')
  assert.ok(!/Bilal|Jo\b|Noor/.test(await patient.locator('body').innerText()))
  assert.equal(await patient.locator('.demobar, #assistant').count(), 0)
  await click(patient, 'accept'); await heading(patient, 'You said yes')
  await click(staff, 'open-Bilal', 'decline', 'back-desk'); await heading(staff, 'Bilal stays put. Still 28 days gained')
  await heading(patient, 'Would you like to come on January 7'); await click(patient, 'accept'); await heading(patient, 'You said yes')
  for (const n of ['Jo', 'Noor']) { await click(staff, 'open-' + n, 'accept'); await heading(staff, 'You said yes'); await click(staff, 'back-desk') }
  await heading(staff, 'Everyone affected said yes'); await click(staff, 'confirm'); await heading(staff, 'Three people. Twenty-eight fewer days')
  await heading(patient, 'You are booked for January 7')
  await click(staff, 'again'); assert.match(await staff.locator('.receipt').innerText(), /Applied\s+1 time/)
  await click(staff, 'reset'); await heading(staff, 'January 7 is open'); await heading(dispatcher, 'This request has ended')
  await patient.locator('text=This link no longer works').waitFor()
  assert.deepEqual(errors, [])
})

test('the button opens the dispatcher’s desk in a new tab, more than once, and says so when it cannot', { timeout: 60_000 }, async () => {
  const staff = await person(sys.browser, errors); await staff.goto(origins.clinic + '/app')
  // A page that may not open tabs by script, as with a popup blocker. The button is a link, so it still works.
  await staff.evaluate(() => { window.open = () => null }); await desk(staff)
  const opens = async () => { const [tab] = await Promise.all([staff.context().waitForEvent('page'), click(staff, 'open-mobility')]); await heading(tab, 'Can Route A arrive earlier'); return tab }
  const first = await opens(); assert.equal(new URL(first.url()).hash, ''); await staff.getByText('opens in another tab').waitFor()
  await first.close(); const second = await opens(); await click(second, 'offer-530'); await heading(staff, 'Four people could come earlier')
  // A browser that opens no new tab at all: the same desk in this tab, then Back.
  const one = await person(sys.browser, errors); await one.goto(origins.clinic + '/app'); await desk(one)
  await one.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[target=_blank]')) e.preventDefault() }))
  await click(one, 'open-mobility'); await one.getByRole('link', { name: 'Open it in this tab' }).click(); await heading(one, 'Can Route A arrive earlier')
  await click(one, 'offer-530'); await one.getByText('The clinic has your offer').waitFor(); await one.goBack(); if (!one.url().startsWith(origins.clinic)) await one.goBack(); await heading(one, 'Four people could come earlier')
  const old = await staff.context().newPage(); await old.goto(`${origins.clinic}/api/go/mobility?g=999`); await heading(old, 'The desk could not open')
  const stranger = await person(sys.browser, []); assert.equal((await stranger.goto(`${origins.clinic}/api/go/mobility?g=1`)).status(), 401)
  assert.deepEqual(errors, [])
})
test('the desk opens by itself when the first request fails or never answers', { timeout: 40_000 }, async () => {
  await Promise.all(['fails', 'hangs'].map(async how => {
    const p = await person(sys.browser, errors); let n = 0
    await p.route('**/api/room', r => r.request().method() === 'POST' && n++ === 0 ? how === 'fails' ? r.fulfill({ status: 503, body: '{"error":"SERVER"}' }) : undefined : r.continue())
    await p.goto(origins.clinic + '/app'); await p.locator('h1', { hasText: 'January 7 is open' }).waitFor({ timeout: 16_000 }); assert.equal(n, 2, how)
  }))
})
test('the assistant: a no sends nothing, a yes is the same consent, and a new fact is read', { timeout: 60_000 }, async () => {
  const staff = await person(sys.browser, errors), dispatcher = await person(sys.browser, errors), seen = await standIn(staff)
  await staff.goto(origins.clinic + '/app'); await heading(staff, 'January 7 is open')
  const reads = await staff.evaluate(async () => Object.fromEntries(await Promise.all(['read_case', 'check_plans', 'find_shift', 'read_receipt'].map(async n => [n, await globalThis.thirdturn.read(n)]))))
  assert.match(JSON.stringify(reads.find_shift), /10/); for (const [n, r] of Object.entries(reads)) assert.ok(Object.keys(r).length > 1, n)
  await click(staff, 'ask')
  await staff.locator('#assistant-status', { hasText: 'Ready' }).waitFor() // No key is asked for: this site pays.
  const ask = async (text = 'What ride can the mobility desk offer?') => { await staff.fill('#ns-input', text); await staff.press('#ns-input', 'Enter') }
  const answer = text => staff.locator('#ns-msgs .ns-msg.bot', { hasText: text }).last().waitFor()
  const contacts = () => staff.evaluate(async () => (await (await fetch('/api/room')).json()).room.contacts)
  await ask(); await staff.locator('[data-d=decline]').click(); await answer('declined')
  assert.deepEqual([await contacts(), staff.partnerRequests], [0, []])
  assert.equal(await staff.locator('[data-d=always]').isVisible(), false)
  const cards = await staff.locator('#ns-msgs .ns-consent').count(); await ask('Is there a ride for Mina?'); await staff.locator('.toast', { hasText: 'names never leave the clinic' }).waitFor(); await answer('declined')
  assert.deepEqual([await staff.locator('#ns-msgs .ns-consent').count(), await contacts(), staff.partnerRequests], [cards, 0, []], 'a request with a name is stopped before anyone is asked')
  await ask(); await staff.locator('[data-d=allow]').last().click(); await answer('No offer has been made')
  assert.equal(await contacts(), 1); assert.ok(staff.partnerRequests.length > 0)
  await ask('Say nothing'); await answer('The model sent an empty reply')
  await click(staff, 'ask-close'); await heading(staff, 'The question is with the dispatcher')
  await pair(staff, dispatcher); await click(dispatcher, 'offer-530'); await heading(staff, 'Four people could come earlier')
  await click(staff, 'ask'); await ask(); await staff.locator('[data-d=allow]').last().click(); await answer('Offer arrives 08:50')
  const partnerSaw = seen.filter(s => s.who === 'partner').map(s => s.text).join(' ')
  assert.ok(partnerSaw && !/Mina|Bilal|Noor/.test(partnerSaw), 'the partner’s agent never receives a name')
  assert.ok(seen.every(s => s.to === origins.clinic && s.key === null), 'every model request goes through the clinic’s own server, without a key')
  // A visitor may still use their own account. Then their key goes to the provider and never to this site.
  const n = seen.length; await click(staff, 'ai-change', 'ai-own'); await staff.fill('#ns-key', 'stand-in-not-a-real-key'); await click(staff, 'ns-apply'); await staff.waitForLoadState()
  await staff.locator('#ask-ai', { hasText: 'Your key' }).waitFor()
  await ask('Say nothing'); await answer('The model sent an empty reply')
  assert.ok(seen.length > n && seen.slice(n).every(s => s.to !== origins.clinic && s.key === 'Bearer stand-in-not-a-real-key'), JSON.stringify(seen.slice(n).map(s => s.to)))
  await click(staff, 'ask-close', 'view-activity'); assert.match(await staff.locator('main').innerText(), /Contacted Mobility desk/)
  assert.deepEqual(errors, [])
})
})
