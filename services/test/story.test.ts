import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import pg from 'pg'
import { days, names } from '@thirdturn/domain/kit.ts'
import { rideRequest } from '@thirdturn/domain/fixture.ts'
// @ts-ignore plain JavaScript module
import { fromFacts } from '../../ThirdTurn-Engineering-Kit/engine/evidence.mjs'
import { Client, Staff, answer, boot, desk, offered, type Json } from './helpers.ts'

let t: Awaited<ReturnType<typeof boot>>, sql: pg.Client
before(async () => { t = await boot(8280); sql = new pg.Client(t.config); await sql.connect() })
after(async () => { await sql.end(); await t.end() })
const visits = async (scenario: string) => (await sql.query('SELECT v.person, v.slot FROM clinic.visits v JOIN clinic.rooms r ON r.id = v.room_id AND r.generation = v.generation WHERE r.scenario = $1 ORDER BY v.original_slot', [scenario])).rows.map(r => r.slot as number)
const touched = (scenario: string) => sql.query('SELECT (SELECT count(*) FROM mobility.requests WHERE scenario = $1) + (SELECT count(*) FROM imaging.requests WHERE scenario = $1) + (SELECT count(*) FROM language.requests WHERE scenario = $1) AS n', [scenario]).then(r => Number(r.rows[0].n))

test('the whole story, with a dispatcher and four patients in separate sessions', async () => {
  const staff = new Staff(t.origins.clinic)
  assert.equal((await staff.open()).status, 200)
  const start = t.partnerRequests().length, scenario = staff.room.scenario
  await staff.act({ type: 'find' }); await staff.act({ type: 'review' }); await staff.act({ type: 'deny' })
  assert.equal((await staff.read('mobility')).body.error, 'NO_REQUEST')
  assert.equal(t.partnerRequests().length, start, 'a refusal sends nothing to any partner')
  assert.equal(await touched(scenario), 0)
  assert.equal((await staff.consent()).body.room.contacts, 1)
  assert.equal(t.partnerRequests().length, start + 1)
  assert.equal((await staff.read('mobility')).body.answered, false)

  const mobility = await desk(staff, t.origins.mobility, 'mobility')
  assert.equal(mobility.first.status, 200)
  assert.ok(!/Mina|Bilal|Jo\b|Noor/.test(JSON.stringify(mobility.first.body)), 'the dispatcher sees no patient')
  await mobility.reply(0, { arrive: '08:51' })
  const late = await staff.read('mobility', 1)
  assert.equal(late.body.room.seen.arrive, '08:51')
  assert.equal(late.body.room.log.at(-1).result.startsWith('Nobody can move earlier'), true)
  await mobility.reply(1, { arrive: '08:50' }); await staff.read('mobility', 2)
  assert.match(staff.room.log.at(-1)!.result, /4 could move earlier, 28 days/)

  const links = await staff.links()
  assert.equal((await answer(t.origins.clinic, links.Mina, 'accept')).body.case.said, true)
  assert.equal((await answer(t.origins.clinic, links.Bilal, 'decline')).body.case.kept, true)
  const mina = await new Client(t.origins.clinic, links.Mina).go('GET', '/api/patient')
  assert.equal(mina.body.case.again, true, 'Mina is asked again because the proposal changed')
  await staff.act({ type: 'find' })
  assert.equal((await staff.act({ type: 'confirm', id: 'EARLY', rev: staff.room.rev, staff: true })).body.error, 'INCOMPLETE')
  for (const n of ['Mina', 'Jo', 'Noor'] as const) assert.equal((await answer(t.origins.clinic, links[n], 'accept')).status, 200, n)
  assert.deepEqual(await visits(scenario), [1, 2, 3, 4], 'nothing is written before staff confirm')
  await staff.open()
  const done = await staff.act({ type: 'confirm', id: 'OP-1', rev: staff.room.rev, staff: true })
  assert.deepEqual(done.body.room.receipt.gains.map((g: Json) => [g.person, g.days]), [['Mina', 7], ['Jo', 14], ['Noor', 7]])
  assert.deepEqual(await visits(scenario), [0, 2, 1, 3])
  const again = await staff.act({ type: 'confirm', id: 'OP-1', rev: staff.room.receipt!.rev, staff: true })
  assert.deepEqual(again.body.room.receipt, done.body.room.receipt)
  assert.equal(again.body.room.writes, 1)
})

test('after Bilal declines, losing January 14 interpretation leaves only Mina able to move', async () => {
  const { staff, links } = await offered(t.origins)
  await answer(t.origins.clinic, links.Bilal, 'decline'); await staff.open()
  await staff.act({ type: 'askPartner', partner: 'language', allow: true })
  const language = await desk(staff, t.origins.language, 'language')
  await language.reply(0, { key: 'I14', available: false }); await staff.read('language')
  const plan = async () => (await sql.query('SELECT p.slots, p.open_slot FROM clinic.proposals p JOIN clinic.rooms r ON r.id = p.room_id WHERE r.scenario = $1 AND p.rev = $2', [staff.room.scenario, staff.room.rev])).rows[0]
  assert.deepEqual(await plan(), { slots: [0, 2, 3, 4], open_slot: 1 })
  assert.equal((await answer(t.origins.clinic, links.Mina, 'accept')).status, 200); await staff.open()
  const done = await staff.act({ type: 'confirm', id: 'OP-MINA', rev: staff.room.rev, staff: true })
  assert.deepEqual(done.body.room.receipt.gains.map((g: Json) => [g.person, g.days]), [['Mina', 7]])
  assert.deepEqual(await visits(staff.room.scenario), [0, 2, 3, 4])
})

test('the verified facts give the same plan as the supplied evidence checker', async () => {
  const { staff } = await offered(t.origins)
  const raw = async (o: string) => (await new Client(o).go('GET', `/api/facts/${staff.room.scenario}`)).body
  const as = (f: Json) => ({ ...f, scenario: 'DEMO_A7' }), scan = as((await raw(t.origins.imaging)).windows[0]), [a, b] = (await raw(t.origins.language)).coverage.map(as)
  const src = (f: Json, id: string) => ({ revision: f.revision, id: f[id] }), ride = as(staff.room.seen!)
  const kit = fromFacts({ now: Date.now(), request: rideRequest, ride, scan, jan14: a, jan21: b, cleared: true, sources: { ride: src(ride, 'offerId'), scan: src(scan, 'windowId'), jan14: src(a, 'coverageId'), jan21: src(b, 'coverageId') } })
  assert.deepEqual(kit.reasons, [])
  const ours = (await sql.query('SELECT p.slots, p.open_slot FROM clinic.proposals p JOIN clinic.rooms r ON r.id = p.room_id WHERE r.scenario = $1 AND p.rev = $2', [staff.room.scenario, staff.room.rev])).rows[0]
  assert.deepEqual([ours.slots, ours.open_slot], [kit.plan.slots, kit.plan.open])
})

test('imaging and language facts come only from their own desks, after consent', async () => {
  const staff = new Staff(t.origins.clinic); await staff.open()
  assert.equal((await staff.act({ type: 'facts', patch: { scanner7: false } })).body.error, 'PROVIDER_OWNED')
  assert.equal((await staff.read('imaging')).body.error, 'NO_REQUEST')
  assert.equal(await touched(staff.room.scenario), 0)
  await staff.act({ type: 'askPartner', partner: 'imaging', allow: false })
  assert.equal(await touched(staff.room.scenario), 0)
  await staff.act({ type: 'askPartner', partner: 'imaging', allow: true }); await staff.act({ type: 'askPartner', partner: 'language', allow: true })
  const imaging = await desk(staff, t.origins.imaging, 'imaging'), language = await desk(staff, t.origins.language, 'language')
  const told = async (partner: string) => (await sql.query('SELECT notice FROM clinic.rooms WHERE scenario = $1', [staff.room.scenario])).rows[0].notice[partner] as number
  const seen = staff.room.asked.imaging ?? 0
  await imaging.reply(0, { key: 'S7', available: false }); assert.ok(await told('imaging') > seen, 'the very first change is announced as something new')
  await staff.read('imaging'); assert.equal(await told('imaging'), staff.room.asked.imaging)
  assert.equal(staff.room.facts.scanner7, false)
  await language.reply(0, { key: 'I14', available: false }); await staff.read('language')
  assert.deepEqual([staff.room.facts.interpreter14, staff.room.facts.interpreter21], [false, true])
  await imaging.reply(1, { key: 'S7', available: true }); await staff.read('imaging')
  assert.equal(staff.room.facts.scanner7, true)
})

test('a reset ends the old request, desk session, patient links and stale tabs', async () => {
  const { staff, mobility, links } = await offered(t.origins), old = staff.generation, was = staff.room.scenario
  await staff.reset()
  assert.equal(staff.generation, old + 1); assert.notEqual(staff.room.scenario, was); assert.equal(staff.room.contacts, 0)
  assert.equal((await staff.go('POST', '/api/act', { generation: old, action: { type: 'find' } })).body.error, 'OLD_ROOM')
  assert.equal((await mobility.reply(1, { arrive: '08:45' })).status, 401)
  assert.equal((await new Client(t.origins.clinic, links.Mina).go('GET', '/api/patient')).status, 409)
  assert.deepEqual(await visits(staff.room.scenario), [1, 2, 3, 4])
})

test('two visitors never see each other’s room', async () => {
  const a = new Staff(t.origins.clinic), b = new Staff(t.origins.clinic); await a.open(); await b.open()
  await a.act({ type: 'find' }); await b.open()
  assert.notEqual(a.room.scenario, b.room.scenario); assert.equal(b.room.step, 'blocked')
  assert.equal(names.length, 4); assert.equal(days.length, 5)
})
