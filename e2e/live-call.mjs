// One real call: real speech recognition, a real model and a real voice. It spends a little, so it is not part of any test run.
// Run on macOS with the system started and both keys in .env. The system voice asks the question.
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { click, heading, open, origins, person } from './helpers.mjs'

const question = process.env.QUESTION ?? 'What is the smallest change that would fill January seventh, and how many people could move?'
const wav = join(tmpdir(), `thirdturn-ask-${process.pid}.wav`)
execFileSync('say', ['-o', wav, '--data-format=LEI16@16000', `[[slnc 12000]] ${question} [[slnc 1500]]`]) // Waits for the greeting to end.
const sys = await open(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`]), errors = []
const p = await person(sys.browser, errors, undefined, { permissions: ['microphone'] }), steps = [], began = Date.now()
p.on('response', async r => { const u = new URL(r.url()); if (/\/api\/(ai|voice\/)/.test(u.pathname)) steps.push({ at: Date.now() - began, path: u.pathname, status: r.status(), ...(u.pathname.endsWith('say') ? { spoken: r.request().postDataJSON().text } : {}), ...(u.pathname.endsWith('hear') ? { heard: (await r.json().catch(() => ({}))).text } : {}) }) })
try {
  await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open'); await click(p, 'ask', 'call-start')
  const guard = setTimeout(() => sys.close(), 110_000)
  await p.waitForResponse(r => r.url().endsWith('/api/voice/say'), { timeout: 100_000 })
  await p.locator('#call[data-state=speaking]').waitFor({ timeout: 10_000 }); await p.screenshot({ path: process.env.SHOT ?? join(tmpdir(), 'thirdturn-call.png') })
  await p.locator('#call[data-state=listening]').waitFor({ timeout: 45_000 }); clearTimeout(guard); await click(p, 'call-end')
} catch (e) { console.log('STOPPED', e.message.slice(0, 200), await p.locator('#call').innerText().catch(() => '')) }
const out = JSON.stringify({ when: new Date().toISOString(), asked: question, seconds: Math.round((Date.now() - began) / 1000), page_errors: errors, steps }, null, 2)
console.log(out); writeFileSync(new URL('../reports/live-call.json', import.meta.url), out); rmSync(wav, { force: true })
await sys.close().catch(() => {})
