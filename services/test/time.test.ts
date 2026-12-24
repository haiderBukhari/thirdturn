import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { Client, Staff, answer, boot, offered } from './helpers.ts'

let t: Awaited<ReturnType<typeof boot>>
before(async () => { t = await boot(8300, { OFFER_SECONDS: '3', INVITE_SECONDS: '1' }) })
after(async () => { await t.end() })

test('an expired offer blocks answers and confirmation, and a fresh one works', async () => {
  const { staff, mobility, links } = await offered(t.origins)
  assert.equal((await answer(t.origins.clinic, links.Mina, 'accept')).status, 200)
  await wait(3100)
  const late = await new Client(t.origins.clinic, links.Bilal).go('POST', '/api/patient/decision', { version: 1, proposalId: 'CURRENT', revision: staff.room.rev, decision: 'accept' })
  assert.ok([409, 410].includes(late.status), late.body.error)
  await staff.open(); assert.equal(staff.room.votes.length, 0); assert.equal(staff.room.expiredNoted, true)
  assert.equal((await staff.act({ type: 'confirm', id: 'OP', rev: staff.room.rev, staff: true })).status, 410)
  await staff.consent(); assert.equal((await staff.read('mobility')).body.answered, false, 'the old reply does not count for a new request')
  assert.equal((await mobility.reply(1, { arrive: '08:50' })).status, 200)
  await staff.read('mobility', 2); assert.equal(staff.room.seen!.revision, 2)
})
test('an invitation dies after its time', async () => {
  const staff = new Staff(t.origins.clinic); await staff.open(); await staff.consent()
  const invite = await staff.invite('mobility'); await wait(1100)
  assert.equal((await new Client(t.origins.mobility).go('POST', '/api/redeem', { token: String(invite.url).split('#')[1] })).status, 410)
})
test('if the partner is down, the request is not recorded as sent and nothing is confirmed blindly', async () => {
  const staff = new Staff(t.origins.clinic); await staff.open(); await staff.act({ type: 'review' })
  const ready = await offered(t.origins); for (const l of Object.values(ready.links)) await answer(t.origins.clinic, l, 'accept')
  await ready.staff.open(); await t.run.stop('mobility')
  assert.equal((await staff.act({ type: 'allow' })).body.error, 'UNREACHABLE')
  await staff.open(); assert.deepEqual([staff.room.step, staff.room.contacts], ['consent', 0])
  const c = await ready.staff.act({ type: 'confirm', id: 'OP', rev: ready.staff.room.rev, staff: true })
  assert.notEqual(c.status, 200); await ready.staff.open(); assert.equal(ready.staff.room.receipt, null)
})
