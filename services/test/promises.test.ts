import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import pg from 'pg'
import { Client, answer, boot, desk, offered, type Json } from './helpers.ts'

let t: Awaited<ReturnType<typeof boot>>, sql: pg.Client
before(async () => { t = await boot(8330); sql = new pg.Client(t.config); await sql.connect() })
after(async () => { await sql.end(); await t.end() })
const kept = async (site: string, scenario: string) => (await sql.query(`SELECT operation, status, items, revision FROM ${site}.reservations WHERE scenario = $1 ORDER BY created_at`, [scenario])).rows as Json[]
const everyone = ['Mina', 'Bilal', 'Jo', 'Noor'] as const
/** Everybody has said yes to an 08:50 ride. `more` also asks the other two partners first. */
async function ready(more = false) {
  const o = await offered(t.origins)
  if (more) for (const partner of ['imaging', 'language']) { await o.staff.act({ type: 'askPartner', partner, allow: true }); await o.staff.read(partner) }
  for (const n of everyone) assert.equal((await answer(t.origins.clinic, o.links[n], 'accept')).status, 200, n)
  await o.staff.open(); return o
}
const confirm = (o: Awaited<ReturnType<typeof ready>>, id: string) => o.staff.act({ type: 'confirm', id, rev: o.staff.room.rev, staff: true })

test('confirm reserves with every partner that was asked, once', async () => {
  const o = await ready(true), s = o.staff.room.scenario
  assert.equal((await confirm(o, 'OP-A1')).status, 200)
  assert.deepEqual(o.staff.room.bookings!.map(b => [b.partner, b.state]), [['mobility', 'reserved'], ['imaging', 'reserved'], ['language', 'reserved']])
  assert.deepEqual((await kept('language', s))[0].items, ['I21'])
  await o.staff.act({ type: 'confirm', id: 'OP-A1', rev: o.staff.room.receipt!.rev, staff: true })
  for (const site of ['mobility', 'imaging', 'language']) assert.deepEqual((await kept(site, s)).map(r => r.status), ['reserved'], site)
})
test('the dispatcher withdraws after the receipt: staff and Mina learn it with nobody watching, and no date moves', async () => {
  const o = await ready(); await confirm(o, 'OP-B1')
  const receipt = o.staff.room.receipt
  const said = await o.mobility.reply(1, { unavailable: true })
  assert.equal(said.status, 200); assert.equal(said.body.notified, true)
  await o.staff.open() // No read is asked for: the clinic's server followed the notice itself.
  assert.equal(o.staff.room.bookings![0].state, 'lost'); assert.deepEqual(o.staff.room.receipt, receipt)
  const see = async (n: 'Mina' | 'Jo') => (await new Client(t.origins.clinic, o.links[n]).go('GET', '/api/patient')).body.case
  assert.equal((await see('Mina')).alert, 'ride'); assert.equal((await see('Jo')).alert, null); assert.deepEqual((await see('Mina')).booked, { to: 0 })
  assert.equal((await kept('mobility', o.staff.room.scenario))[0].status, 'cancelled')
  assert.equal((await o.staff.act({ type: 'rebook', partner: 'mobility' })).body.error, 'NO_OFFER')
  await o.mobility.reply(2, { arrive: '08:50' }); await o.staff.open()
  assert.equal((await o.staff.act({ type: 'rebook', partner: 'mobility' })).status, 200)
  assert.equal(o.staff.room.bookings![0].state, 'reserved')
  assert.deepEqual((await kept('mobility', o.staff.room.scenario)).map(r => r.status), ['cancelled', 'reserved'])
})
test('a ride that changed just before confirm is not reserved and nothing is written', async () => {
  const o = await ready()
  await o.mobility.reply(1, { arrive: '08:51' })
  const r = await confirm(o, 'OP-C1')
  assert.equal(r.body.error, 'CONFLICT')
  await o.staff.open(); assert.equal(o.staff.room.receipt, null)
  assert.deepEqual(await kept('mobility', o.staff.room.scenario), [])
})
test('one partner does not answer: the others get their reservation back, and a second try works', async () => {
  const o = await ready(true), s = o.staff.room.scenario, real = globalThis.fetch
  globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => String(url) === `${t.origins.imaging}/api/reservations` ? Promise.reject(new Error('down')) : real(url, init)) as typeof fetch
  try { assert.equal((await confirm(o, 'OP-D1')).body.error, 'NOT_RESERVED') } finally { globalThis.fetch = real }
  await o.staff.open(); assert.equal(o.staff.room.receipt, null)
  assert.deepEqual((await kept('mobility', s)).map(r => r.status), ['released'])
  assert.equal((await confirm(o, 'OP-D1')).status, 200)
  assert.deepEqual((await kept('mobility', s)).map(r => r.status), ['reserved'])
  assert.equal(o.staff.room.writes, 1)
})
test('scanner failure: ask about the second scanner, choose it, ask everybody again, reserve that one', async () => {
  const o = await ready()
  await o.staff.act({ type: 'askPartner', partner: 'imaging', allow: true })
  const scan = await desk(o.staff, t.origins.imaging, 'imaging')
  assert.equal(scan.first.body.windows.length, 1, 'the second scanner is not mentioned before it is asked about')
  await scan.reply(0, { key: 'S7', available: false }); await o.staff.read('imaging')
  assert.equal(o.staff.room.facts.scanner7, false); assert.deepEqual(o.staff.room.votes, [])
  assert.equal((await o.staff.act({ type: 'useBackup' })).body.error, 'NO_OFFER')
  await o.staff.act({ type: 'askBackup', allow: true })
  assert.deepEqual(o.staff.room.backup, { state: 'offered', feeCents: 1800 })
  await o.staff.act({ type: 'useBackup' })
  assert.deepEqual(o.staff.room.votes, [])
  for (const n of everyone) assert.equal((await answer(t.origins.clinic, o.links[n], 'accept')).status, 200, n)
  await o.staff.open(); assert.equal((await confirm(o, 'OP-E1')).status, 200)
  assert.deepEqual((await kept('imaging', o.staff.room.scenario))[0].items, ['S8'])
  await scan.reply(1, { key: 'S7', available: true }); await o.staff.open()
  assert.equal(o.staff.room.bookings!.find(b => b.partner === 'imaging')!.state, 'reserved', 'the usual scanner coming back does not disturb it')
  await scan.reply(2, { key: 'S8', available: false }); await o.staff.open()
  assert.equal(o.staff.room.bookings!.find(b => b.partner === 'imaging')!.state, 'lost')
})
test('only the clinic can reserve or release', async () => {
  const o = await offered(t.origins), c = new Client(t.origins.mobility), s = o.staff.room.scenario
  for (const path of ['/api/reservations', '/api/reservations/release']) assert.ok((await c.go('POST', path, { scenario: s, operation: 'OP-X1', revision: 1, items: ['Q7'] })).status >= 400)
  assert.deepEqual(await kept('mobility', s), [])
})
