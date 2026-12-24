// A live call from start to finish with a pretend microphone, a scripted model and scripted speech. Nothing is spent.
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after, before } from 'node:test'
import { click, heading, open, origins, person, standIn } from './helpers.mjs'

/** A wave file: 1.2 seconds of a voice-like tone, then silence. Chrome plays it as the microphone, over and over. */
const wav = join(tmpdir(), `thirdturn-mic-${process.pid}.wav`), rate = 16_000, sound = new Int16Array(rate * 4)
for (let i = 0; i < rate * 1.2; i++) sound[i] = 9000 * Math.sin(i / rate * 2 * Math.PI * 180) * (0.6 + 0.4 * Math.sin(i / rate * 25))
const head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + sound.byteLength, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22)
head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(sound.byteLength, 40)
writeFileSync(wav, Buffer.concat([head, Buffer.from(sound.buffer)]))
const short = readFileSync(new URL('../sites/shared/voice/still.mp3', import.meta.url)), errors = []
let sys
before(async () => { sys = await open(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`]) })
after(async () => { await sys.close(); rmSync(wav, { force: true }) })

async function caller(words) {
  const p = await person(sys.browser, errors, undefined, { permissions: ['microphone'] }), said = [], clips = [], lines = []
  await standIn(p)
  await p.route('**/api/voice', r => r.fulfill({ json: { on: true } }))
  await p.route('**/voice/*.mp3', r => { lines.push(r.request().url().match(/([\w-]+)\.mp3/)[1]); return r.fulfill({ body: short, contentType: 'audio/mpeg' }) })
  await p.route('**/api/voice/hear', r => { clips.push(r.request().headers()['content-type']); return r.fulfill({ json: { text: words[clips.length - 1] ?? 'Goodbye.' } }) })
  await p.route('**/api/voice/say', r => { said.push(r.request().postDataJSON().text); return r.fulfill({ body: short, contentType: 'audio/mpeg' }) })
  await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open'); await click(p, 'ask'); await p.locator('#call-start').waitFor()
  return { p, said, clips, lines, state: s => p.locator(`#call[data-state=${s}]`).waitFor({ timeout: 15_000 }) }
}
const room = p => p.evaluate(async () => (await (await fetch('/api/room')).json()).room)

test('a call: ask aloud, permission needs a click, the answer is read out, goodbye hangs up', { timeout: 60_000 }, async () => {
  const { p, said, clips, lines, state } = await caller(['What ride can the mobility desk offer?'])
  await click(p, 'call-start'); await state('permission')
  assert.equal((await room(p)).contacts, 0, 'speaking alone contacts nobody')
  await p.locator('[data-d=allow]').last().click(); await state('off')
  assert.equal(await p.locator('#ns-msgs .ns-msg.user').first().innerText(), 'What ride can the mobility desk offer?')
  assert.deepEqual([said.length, clips.length], [1, 2]); assert.match(said[0], /No offer has been made/); assert.ok(!/DEMO_|[*_]/.test(said[0]), said[0])
  assert.deepEqual(['hello-clinic', 'wait', 'permission', 'bye'].filter(l => !lines.includes(l)), [])
  assert.match(clips[0], /^audio\/(webm|mp4)/); assert.deepEqual([(await room(p)).contacts, (await room(p)).writes], [1, 0])
})
test('hanging up, closing the panel and a refused microphone all let go of the microphone', { timeout: 60_000 }, async () => {
  const { p, clips, state } = await caller([])
  await p.evaluate(() => { const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async o => globalThis.mic = await ask(o) })
  const open = () => p.evaluate(() => mic.getTracks().some(t => t.readyState === 'live'))
  await click(p, 'call-start'); await state('listening'); await click(p, 'call-mute'); assert.equal(await p.locator('#call-state').innerText(), 'Muted')
  assert.equal(await open(), true); await click(p, 'call-end'); await state('off'); assert.equal(await open(), false)
  await click(p, 'call-start'); await state('listening'); await click(p, 'ask-close'); assert.equal(await open(), false)
  await click(p, 'ask'); const n = clips.length
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError') } })
  await click(p, 'call-start'); await p.locator('#call-note', { hasText: 'microphone is blocked' }).waitFor(); assert.equal(await p.locator('#call-start').isVisible(), true)
  assert.equal(clips.length, n); assert.deepEqual(errors, [])
})
