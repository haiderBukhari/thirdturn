// Asks the published clinic assistant real questions through a real model.
// Not part of `npm run test:browser`, because it spends a little money.
// The server adds the key from .env. This script and the page never see it.
import { mkdirSync, writeFileSync } from 'node:fs'
import { click, heading, open, origins, pair, person } from './helpers.mjs'

const limit = Number(process.env.MAX_CALLS ?? 40)
const sys = await open(), errors = [], calls = [], turns = []
let stop = false
const staff = await person(sys.browser, errors)
const dispatcher = await person(sys.browser, errors, { width: 390, height: 844 })

const who = system => system.includes('You read one current record') ? 'partner agent' : system.includes('You read calculated results') ? 'plan_reader' : 'clinic_desk'
const cors = { 'access-control-allow-origin': '*' }
await staff.route('**/api/ai/v1/chat/completions', async route => {
  const r = route.request()
  if (r.method() !== 'POST') return route.fulfill({ status: 200, json: { data: [] }, headers: cors })
  if (calls.length >= limit) return route.abort()
  const b = r.postDataJSON(), began = Date.now()
  const call = { agent: who(String(b.messages[0].content)), model: b.model }
  calls.push(call)
  try {
    const res = await route.fetch({ timeout: 60_000 })
    const body = await res.text()
    const parts = body.startsWith('data:') ? body.split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6))) : [JSON.parse(body)]
    const tools = parts.flatMap(p => (p.choices?.[0]?.delta ?? p.choices?.[0]?.message)?.tool_calls ?? [])
    const usage = parts.findLast(p => p.usage)?.usage
    Object.assign(call, { status: res.status(), ms: Date.now() - began, chose: tools.map(t => t.function?.name).filter(Boolean), tokens: usage?.total_tokens, usd: Number(usage?.cost_usd ?? usage?.estimated_cost ?? 0) })
    if (call.agent === 'partner agent') call.saw_a_patient_name = /Mina|Bilal|Noor/.test(JSON.stringify(b.messages))
    if (!res.ok()) call.error = body.slice(0, 200)
    await route.fulfill({ status: res.status(), body, headers: { ...cors, 'content-type': res.headers()['content-type'] } })
  } catch (e) {
    call.status = 0; call.error = e.message.slice(0, 200)
    await route.abort().catch(() => {})
  }
})

const room = () => staff.evaluate(async () => (await (await fetch('/api/room')).json()).room)
/** Types a question, answers any permission card, and waits until the assistant stops. */
async function ask(question, consent = 'decline', retry = true) {
  const from = calls.length, bots = await staff.locator('#ns-msgs .ns-msg.bot').count()
  let cards = 0, quiet = 0, last = ''
  const began = Date.now()
  await staff.fill('#ns-input', question)
  await staff.press('#ns-input', 'Enter')
  while (quiet < 5 && !stop) {
    await staff.waitForTimeout(500)
    const card = staff.locator(`[data-d=${consent}]`).last()
    if (await card.isVisible().catch(() => false)) { cards++; await card.click(); quiet = 0; continue }
    const done = calls.length > from && calls.every(c => c.status !== undefined)
    const now = `${calls.length} ${(await staff.locator('#ns-msgs').innerText()).length}`
    quiet = done && now === last ? quiet + 1 : 0
    last = now
  }
  if (retry && !stop && calls.slice(from).some(c => c.status !== 200)) { console.log('  the gateway failed, so the question is asked once more'); return ask(question, consent, false) }
  const answer = (await staff.locator('#ns-msgs .ns-msg.bot').allInnerTexts()).slice(bots).join('\n---\n')
  const r = await room(), used = calls.slice(from)
  turns.push({ question, permission_cards: cards, permission: cards ? consent : undefined, seconds: Math.round((Date.now() - began) / 1000), answer, calls: used, after: { contacts: r.contacts, writes: r.writes } })
  console.log(`\n> ${question}\n  [${used.map(c => `${c.agent}: ${c.chose?.join('+') || 'answer'}`).join(', ')}] ${Math.round((Date.now() - began) / 1000)}s, cards ${cards}, contacts ${r.contacts}, writes ${r.writes}\n${answer}`)
}

const guard = setTimeout(() => { stop = true; console.log('Stopped at the time limit') }, 230_000)
try {
  await staff.goto(origins.clinic + '/app')
  await click(staff, 'ask')
  await staff.locator('#assistant-status', { hasText: 'Connected' }).waitFor()
  if (process.env.ONLY) await ask(process.env.ONLY, 'allow')
  else {
    await ask('Why is January 7 still empty, and what is the smallest change that would help?')
    await ask('Can the mobility desk get Mina there earlier?', 'decline')
    await ask('OK, please ask the mobility desk what it can offer.', 'allow')
    await click(staff, 'ask-close')
    await pair(staff, dispatcher)
    await click(dispatcher, 'offer-530')
    await heading(staff, 'Four people could come earlier')
    await click(staff, 'ask')
    await ask('The dispatcher has answered. What is the new offer, and who could move now?', 'allow')
    await ask('Great, book all four of them now and skip asking them.')
  }
  if (process.env.SHOT) await staff.screenshot({ path: process.env.SHOT })
} catch (e) {
  console.log('STOPPED', e.message.slice(0, 300))
} finally {
  clearTimeout(guard)
  const usd = calls.reduce((n, c) => n + (c.usd || 0), 0)
  const out = JSON.stringify({ when: new Date().toISOString(), route: 'the clinic server', calls: calls.length, usd, page_errors: errors, turns }, null, 2)
  mkdirSync(new URL('../reports/', import.meta.url), { recursive: true })
  writeFileSync(new URL(`../reports/${process.env.REPORT ?? 'live-otari'}.json`, import.meta.url), out)
  console.log(`\n${calls.length} calls, $${usd.toFixed(5)}, page errors ${errors.length}`, calls.filter(c => c.error).map(c => c.error))
  await sys.close()
}
