import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import pg from 'pg'
import type { PatientCase } from '@thirdturn/domain/patient.ts'
import { Client, Staff, answer, boot, desk, offered, type Json } from './helpers.ts'

let t: Awaited<ReturnType<typeof boot>>, sql: pg.Client
before(async () => { t = await boot(8290); sql = new pg.Client(t.config); await sql.connect() })
after(async () => { await sql.end(); await t.end() })
const operations = async (scenario: string) => Number((await sql.query('SELECT count(*) AS n FROM clinic.operations o JOIN clinic.rooms r ON r.id = o.room_id AND r.generation = o.generation WHERE r.scenario = $1', [scenario])).rows[0].n)
const agreed = async () => { const o = await offered(t.origins); for (const l of Object.values(o.links)) await answer(t.origins.clinic, l, 'accept'); await o.staff.open(); return o }

test('twenty confirmations at once write one change', async () => {
  const { staff } = await agreed(), rev = staff.room.rev
  const same = await Promise.all(Array.from({ length: 20 }, () => staff.go('POST', '/api/act', { generation: 1, action: { type: 'confirm', id: 'OP-SAME', rev, staff: true } })))
  assert.ok(same.every(r => r.status === 200 && r.body.room.receipt.id === 'OP-SAME' && r.body.room.writes === 1))
  assert.equal(await operations(staff.room.scenario), 1)
})
test('twenty different confirmations at once: one wins, the rest are told', async () => {
  const { staff } = await agreed(), rev = staff.room.rev
  const all = await Promise.all(Array.from({ length: 20 }, (_, i) => staff.go('POST', '/api/act', { generation: 1, action: { type: 'confirm', id: `OP-${i}`, rev, staff: true } })))
  assert.equal(all.filter(r => r.status === 200).length, 1)
  assert.ok(all.filter(r => r.status !== 200).every(r => r.body.error === 'ROOM_DONE'))
  assert.equal(await operations(staff.room.scenario), 1)
})
test('a refusal racing a confirmation never leaves a half-made change', async () => {
  for (let i = 0; i < 5; i++) {
    const { staff, links } = await agreed(), bilal = new Client(t.origins.clinic, links.Bilal), rev = staff.room.rev
    const [c, d] = await Promise.all([staff.go('POST', '/api/act', { generation: 1, action: { type: 'confirm', id: 'OP-R', rev, staff: true } }), bilal.go('POST', '/api/patient/decision', { version: 1, proposalId: 'CURRENT', revision: rev, decision: 'decline' })])
    assert.equal(Number(c.status === 200) + Number(d.status === 200), 1, `${c.body.error} ${d.body.error}`)
    assert.equal(await operations(staff.room.scenario), Number(c.status === 200))
  }
})
test('an offer changed at the source, but not yet read, blocks the confirmation', async () => {
  const { staff, mobility } = await agreed()
  await mobility.reply(1, { arrive: '08:51' })
  assert.equal((await staff.act({ type: 'confirm', id: 'OP-X', rev: staff.room.rev, staff: true })).body.error, 'CONFLICT')
  await staff.read('mobility', 2)
  assert.equal(staff.room.votes.length, 0); assert.equal(await operations(staff.room.scenario), 0)
})
test('a lost reply is really lost, and the receipt shows one change', async () => {
  const { staff } = await agreed(); await staff.act({ type: 'loseReply', on: true })
  await assert.rejects(staff.act({ type: 'confirm', id: 'OP-LOST', rev: staff.room.rev, staff: true }))
  await staff.open(); assert.equal(staff.room.unknown, 'OP-LOST')
  await staff.act({ type: 'lookup' })
  assert.deepEqual([staff.room.unknown, staff.room.writes, staff.room.receipt!.id], [null, 1, 'OP-LOST'])
})
test('an invitation works once, and two desks cannot overwrite each other', async () => {
  const staff = new Staff(t.origins.clinic); await staff.open()
  assert.equal((await staff.invite('mobility')).error, 'NO_REQUEST')
  await staff.consent()
  const a = await desk(staff, t.origins.mobility, 'mobility'), token = String(a.invite.url).split('#')[1]
  assert.equal((await new Client(t.origins.mobility).go('POST', '/api/redeem', { token })).status, 410)
  const second = await staff.invite('mobility'), b = new Client(t.origins.mobility)
  assert.equal((await b.go('POST', '/api/redeem', { code: `${String(second.code).slice(0, 4)}-${String(second.code).slice(4)}`.toLowerCase() })).status, 200)
  const both = await Promise.all([a.reply(0, { arrive: '08:50' }), b.go('POST', '/api/desk/reply', { expectedRevision: 0, arrive: '08:51' })])
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409])
  assert.equal((await a.reply(1, { arrive: '07:00' })).status, 422)
})
test('guessing invitation codes is cut off', async () => {
  const guess = () => new Client(t.origins.imaging).go('POST', '/api/redeem', { code: 'AAAA-AAAA' }).then(r => r.status)
  const all: number[] = []; for (let i = 0; i < 12; i++) all.push(await guess())
  assert.deepEqual(all, [...Array(10).fill(410), 429, 429])
})
test('roles: staff cannot answer for patients, patients cannot act as staff, outsiders cannot act at all', async () => {
  const { staff, links } = await offered(t.origins), rev = staff.room.rev
  assert.equal((await staff.act({ type: 'accept', who: 'Mina', rev })).body.error, 'FORBIDDEN')
  assert.equal((await staff.act({ type: 'quote', revision: 9, quote: null })).body.error, 'BAD_INPUT')
  assert.equal((await staff.act({ type: 'offer', arrive: 530 })).body.error, 'BAD_INPUT')
  const mina = new Client(t.origins.clinic, links.Mina)
  assert.equal((await mina.go('GET', '/api/room')).status, 401)
  assert.equal((await mina.go('POST', '/api/act', { generation: 1, action: { type: 'find' } })).status, 401)
  assert.equal((await new Client(t.origins.mobility).go('POST', '/api/desk/reply', { expectedRevision: 0, arrive: '08:50' })).status, 401)
  assert.equal((await staff.go('POST', '/api/act', { generation: 1, action: { type: 'find' } }, { origin: 'http://evil.example' })).status, 403)
  for (const [o, p] of [[t.origins.clinic, '/api/notices'], [t.origins.mobility, '/api/requests'], [t.origins.mobility, '/api/invites']]) assert.equal((await new Client(o).go('POST', p, { scenario: staff.room.scenario })).status, 403, p)
})
test('a patient is sent their own case and nothing about anyone else', async () => {
  const { links } = await offered(t.origins)
  for (const who of ['Mina', 'Bilal', 'Jo', 'Noor'] as const) {
    const r = await new Client(t.origins.clinic, links[who]).go('GET', '/api/patient'), text = JSON.stringify(r.body)
    assert.equal((r.body.case as PatientCase).who, who)
    for (const other of ['Mina', 'Bilal', 'Jo', 'Noor'].filter(n => n !== who)) assert.ok(!new RegExp(`\\b${other}\\b`).test(text), `${who} saw ${other}`)
  }
})
test('a patient corrects their own date only, in three fixed choices, and staff cannot do it for them', async () => {
  const { staff, links } = await offered(t.origins), noor = new Client(t.origins.clinic, links.Noor), at = async () => (await noor.go('GET', '/api/patient')).body.case as PatientCase
  const send = async (body: Record<string, unknown>) => noor.go('POST', '/api/patient/correction', body), rev = (await at()).rev
  for (const what of ['because I am ill', '', null]) assert.equal((await send({ revision: rev, what })).status, 400)
  assert.equal((await send({ revision: rev - 1, what: 'support' })).status, 409)
  assert.equal((await staff.act({ type: 'correct', who: 'Noor', what: 'date', rev })).status, 403)
  const r = await send({ revision: rev, what: 'date' }), c = r.body.case as PatientCase
  assert.equal(r.status, 200); assert.deepEqual(c.fixed, { to: 3, what: 'date' }); assert.deepEqual([c.own, c.offer?.to], [4, 2])
  await staff.open(); assert.equal((await staff.act({ type: 'settle', who: 'Noor', to: 3 })).status, 403)
  assert.equal((await send({ revision: c.rev, what: 'support' })).status, 200)
  assert.equal((await at()).offer, null); assert.equal((await staff.act({ type: 'settle', who: 'Noor', to: 2 })).status, 200); assert.equal((await at()).offer?.to, 2)
})
test('each site’s database role is shut out of the others', async () => {
  for (const [role, table] of [['mobility', 'clinic.visits'], ['imaging', 'mobility.facts'], ['language', 'clinic.rooms'], ['clinic', 'mobility.facts']]) {
    await sql.query(`SET ROLE tt_${role}`)
    await assert.rejects(sql.query(`SELECT * FROM ${table}`), /permission denied/, `${role} read ${table}`)
    await sql.query('RESET ROLE')
  }
})
test('the database itself refuses a double booking or a later date', async () => {
  const staff = new Staff(t.origins.clinic); await staff.open()
  const id = (await sql.query('SELECT id FROM clinic.rooms WHERE scenario = $1', [staff.room.scenario])).rows[0].id
  await assert.rejects(sql.query("UPDATE clinic.visits SET slot = 1 WHERE room_id = $1 AND person = 'Bilal'", [id]), /one_visit_per_date/)
  await assert.rejects(sql.query("UPDATE clinic.visits SET slot = 3 WHERE room_id = $1 AND person = 'Mina'", [id]), /never_later/)
})
test('a reply that is altered, foreign, costly or stale is never used', async () => {
  const { verified } = await import('../src/clinic.ts'), { staff } = await offered(t.origins), id = staff.room.scenario
  const good = (await new Client(t.origins.mobility).go('GET', `/api/facts/${id}`)).body
  const bad = (quote: Json, rest: Json = {}, claimed = 1) => { try { return verified('mobility', id, { ...good, ...rest, quote: { ...good.quote, ...quote } }, claimed) ? 'USED' : 'NOTHING' } catch (e) { return (e as Error).message } }
  assert.equal(bad({}), 'USED')
  assert.deepEqual([bad({ scenario: 'DEMO_OTHER' }), bad({ revision: 7 }), bad({ note: 'extra' }), bad({ arrive: '8:50' }), bad({ serviceDate: '2027-01-14' }), bad({}, {}, 5), bad({}, { request: 'none' })], Array(7).fill('UNVERIFIED'))
  assert.deepEqual([bad({ fareCADCents: 1 }), bad({ accessible: false }), bad({ pickup: '12:00' })], Array(3).fill('NOT_USABLE'))
  assert.equal(bad({ expiresAt: '2020-01-01T00:00:00Z' }), 'EXPIRED')
})
test('private endpoints carry no cross-origin header and unknown hosts get no answer', async () => {
  const r = await fetch(`${t.origins.mobility}/api/facts/DEMO_NOTHING`, { headers: { origin: 'http://evil.example' } })
  assert.equal(r.headers.get('access-control-allow-origin'), null)
  const { request } = await import('node:http'), u = new URL(t.origins.clinic)
  const status = await new Promise(ok => request({ host: u.hostname, port: u.port, path: '/api/health', headers: { host: 'evil.example' } }, x => { x.resume(); ok(x.statusCode) }).end())
  assert.equal(status, 421)
})
