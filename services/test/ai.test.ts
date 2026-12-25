// The site's own keys, tested against local stand-ins for the two services. No real key, no spending.
import assert from 'node:assert/strict'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import test, { after, before } from 'node:test'
import pg from 'pg'
import { boot } from './helpers.ts'

const seen: { path: string; headers: IncomingHttpHeaders; body: Buffer }[] = []
let refuse = 0
const service = createServer(async (req, res) => {
  const parts: Buffer[] = []; for await (const p of req) parts.push(p)
  seen.push({ path: req.url!, headers: req.headers, body: Buffer.concat(parts) })
  if (refuse > 0) { refuse--; return res.writeHead(502).end('secret upstream detail MODEL-KEY') }
  if (req.url!.includes('speech-to-text')) return res.writeHead(200, { 'content-type': 'application/json' }).end('{"text":" What is the smallest change? "}')
  if (req.url!.includes('text-to-speech')) return res.writeHead(200, { 'content-type': 'audio/mpeg' }).end(Buffer.from([1, 2, 254, 255]))
  res.writeHead(200, { 'content-type': 'text/event-stream' }).write('data: {"a":1}\n\n'); setTimeout(() => res.end('data: [DONE]\n\n'), 20)
})
let t: Awaited<ReturnType<typeof boot>>, sql: pg.Client
before(async () => {
  await new Promise<void>(ok => service.listen(8329, '127.0.0.1', ok))
  t = await boot(8320, { OTARI_API_KEY: 'MODEL-KEY', ELEVENLABS_API_KEY: 'VOICE-KEY', OTARI_BASE_URL: 'http://127.0.0.1:8329', ELEVENLABS_BASE_URL: 'http://127.0.0.1:8329' })
  sql = new pg.Client(t.config); await sql.connect(); await sql.query('DELETE FROM spend.used')
})
after(async () => { await sql.end(); await t.end(); service.closeAllConnections(); service.close() })
const chat = (body: object = {}, headers: Record<string, string> = {}, site = 'clinic') => fetch(`${t.origins[site as 'clinic']}/api/ai/v1/chat/completions`, { method: 'POST',
  headers: { 'content-type': 'application/json', origin: t.origins[site as 'clinic'], ...headers }, body: JSON.stringify({ model: 'google/gemini-2.5-flash', messages: [{ role: 'user', content: 'hi' }], ...body }) })

test('the server adds the key, streams the reply, and forwards nothing else the page sent', async () => {
  const r = await chat({ user: 'someone', max_tokens: 9_000_000 }, { cookie: 'tt_clinic_staff=private' })
  assert.deepEqual([r.status, await r.text()], [200, 'data: {"a":1}\n\ndata: [DONE]\n\n'])
  const at = seen.at(-1)!, body = JSON.parse(at.body.toString())
  assert.equal(at.headers.authorization, 'Bearer MODEL-KEY'); assert.equal(at.headers.cookie, undefined)
  assert.deepEqual([body.user, body.max_tokens, body.stream], [undefined, 4000, true])
  assert.ok(!JSON.stringify([...r.headers]).includes('MODEL-KEY'))
})
test('a visitor’s own key is never mixed with the site’s: a call that carries one is refused and goes nowhere', async () => {
  const n = seen.length, r = await chat({}, { authorization: 'Bearer visitor-key' }), text = await r.text()
  assert.equal(r.status, 400); assert.match(r.headers.get('content-type')!, /text\/plain/); assert.ok(!/visitor-key|MODEL-KEY/.test(text)); assert.equal(seen.length, n)
})
test('the page can show which AI is on and how much of today’s free share is left', async () => {
  await sql.query('DELETE FROM spend.used'); process.env.AI_DAILY_CALLS = '100'
  const read = async () => (await fetch(`${t.origins.clinic}/api/ai`)).json()
  assert.deepEqual(await read(), { on: true, model: 'google/gemini-2.5-flash', left: 1 })
  await chat(); await chat(); assert.equal((await read()).left, .8)
  await sql.query("UPDATE spend.used SET n = 100 WHERE who = 'everyone'"); assert.equal((await read()).left, 0)
  delete process.env.AI_DAILY_CALLS; await sql.query('DELETE FROM spend.used')
})
test('another page, a script without an origin, or another model gets nothing', async () => {
  const n = seen.length
  assert.equal((await chat({}, { origin: 'http://evil.example' })).status, 403)
  assert.equal((await fetch(`${t.origins.clinic}/api/ai/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 403)
  const other = await chat({ model: 'openai/expensive' }); assert.equal(other.status, 400); assert.match(await other.text(), /only pays for/)
  assert.equal(seen.length, n)
})
test('a failed provider call is tried once more, and its own error text is not shown', async () => {
  refuse = 1; assert.equal((await chat()).status, 200)
  refuse = 2; const r = await chat(), text = await r.text()
  assert.equal(r.status, 502); assert.match(text, /did not answer/); assert.ok(!text.includes('MODEL-KEY')); assert.match(r.headers.get('content-type')!, /text\/plain/)
})
test('sound goes through unchanged in both directions, with its own key', async () => {
  const clip = Buffer.alloc(4000, 0xfe), headers = { origin: t.origins.clinic, 'content-type': 'audio/webm' }
  const heard = await fetch(`${t.origins.clinic}/api/voice/hear`, { method: 'POST', headers, body: clip })
  assert.deepEqual(await heard.json(), { text: 'What is the smallest change?' })
  assert.equal(seen.at(-1)!.headers['xi-api-key'], 'VOICE-KEY'); assert.ok(seen.at(-1)!.body.includes(clip))
  const said = await fetch(`${t.origins.clinic}/api/voice/say`, { method: 'POST', headers: { origin: t.origins.clinic, 'content-type': 'application/json' }, body: '{"text":"Ten minutes."}' })
  assert.deepEqual([...new Uint8Array(await said.arrayBuffer())], [1, 2, 254, 255])
  assert.equal((await fetch(`${t.origins.clinic}/api/voice/say`, { method: 'POST', headers: { origin: t.origins.clinic, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(701) }) })).status, 400)
  assert.equal((await fetch(`${t.origins.clinic}/api/voice/hear`, { method: 'POST', headers, body: Buffer.alloc(900_000) })).status, 413)
})
test('one visitor gets a tenth of the day’s allowance, counted across all four sites', async () => {
  await sql.query('DELETE FROM spend.used'); process.env.AI_DAILY_CALLS = '30'
  const from = async (site: string) => (await chat({}, {}, site)).status, n = seen.length
  // Two sites on two loopback addresses, so two visitors. The clinic visitor's fourth call is refused.
  assert.deepEqual([await from('clinic'), await from('clinic'), await from('clinic'), await from('clinic')], [200, 200, 200, 429])
  assert.equal(seen.length, n + 3)
  await sql.query("UPDATE spend.used SET n = 30 WHERE who = 'everyone'")
  const last = await chat({}, {}, 'imaging'); assert.equal(last.status, 429); assert.match(await last.text(), /allowance/)
  const { rows } = await sql.query('SELECT who FROM spend.used'); assert.ok(rows.every(r => /^([0-9a-f]{16}|everyone)$/.test(r.who)), 'no address is stored')
  delete process.env.AI_DAILY_CALLS; await sql.query('DELETE FROM spend.used')
})
test('without keys, the page is told plainly and calls are switched off', async () => {
  delete process.env.OTARI_API_KEY; delete process.env.ELEVENLABS_API_KEY
  const r = await chat(); assert.equal(r.status, 503); assert.match(await r.text(), /not set up/)
  assert.deepEqual(await (await fetch(`${t.origins.clinic}/api/voice`)).json(), { on: false })
})
