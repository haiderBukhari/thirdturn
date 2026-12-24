import assert from 'node:assert/strict'
import { request } from 'node:http'
import test, { after, before } from 'node:test'
import { boot } from './helpers.ts'

let t: Awaited<ReturnType<typeof boot>>
before(async () => { t = await boot(8310, { PORT: '8319' }) })
after(async () => { await t.end() })
const get = (host: string, path: string) => new Promise<{ status: number; body: string }>((ok, no) => {
  request({ host: '127.0.0.1', port: 8319, path, headers: { host } }, r => { let body = ''; r.on('data', d => body += d).on('end', () => ok({ status: r.statusCode!, body })) }).on('error', no).end()
})
test('one port serves four domains, and an unknown name gets nothing but a health answer', async () => {
  for (const [site, origin] of Object.entries(t.origins)) {
    const r = await get(new URL(origin).host, '/api/health')
    assert.deepEqual([r.status, JSON.parse(r.body).site], [200, site])
  }
  assert.match((await get(new URL(t.origins.mobility).host, '/agent-manifest.json')).body, /ride_agent/)
  assert.deepEqual(await get('10.0.0.7:8319', '/api/health'), { status: 200, body: '{"ok":true}' })
  assert.equal((await get('evil.example', '/')).status, 421)
})
test('an open page hears about a change made by another server process', async () => {
  // A serverless host runs several copies. This starts a second one on the same database.
  process.env.VERCEL = '1'
  const { prepare } = await import('../src/server.ts'), { createServer } = await import('node:http'), { byHost } = await import('../src/server.ts')
  const apps = await prepare(t.config, ''), second = createServer(byHost(apps)); await new Promise<void>(ok => second.listen(8318, '127.0.0.1', ok))
  const host = new URL(t.origins.clinic).host
  const post = (port: number, path: string, body: object, cookie = '') => new Promise<{ body: any; cookie: string }>((ok, no) => { const r = request({ host: '127.0.0.1', port, path, method: 'POST', headers: { host, 'content-type': 'application/json', cookie } }, x => { let b = ''; x.on('data', d => b += d).on('end', () => ok({ body: JSON.parse(b), cookie: String(x.headers['set-cookie']?.[0]).split(';')[0] })) }); r.on('error', no); r.end(JSON.stringify(body)) })
  const room = await post(8319, '/api/room', {})
  let text = ''; const page = request({ host: '127.0.0.1', port: 8318, path: '/api/events', headers: { host, cookie: room.cookie } }, r => r.on('data', d => text += d).on('error', () => {})); page.on('error', () => {}); page.end()
  const until = async (re: RegExp) => { for (let i = 0; i < 80 && !re.test(text); i++) await new Promise(ok => setTimeout(ok, 50)); assert.match(text, re) }
  try {
    await until(/"rev":1/); text = ''
    await post(8319, '/api/act', { generation: 1, action: { type: 'find' } }, room.cookie); await until(/"n":\d/); text = ''
    await post(8319, '/api/reset', {}, room.cookie); await until(/"reset":true/)
  } finally { delete process.env.VERCEL; page.destroy(); for (const a of apps) { a.stop?.(); await a.db.end() } second.closeAllConnections(); second.close() }
})
