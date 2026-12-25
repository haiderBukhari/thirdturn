import { chromium } from 'playwright-core'
import { origins } from '../services/src/config.ts'
import { start } from '../services/src/server.ts'
export { origins }
/** Uses the running system if there is one, or starts it. Needs a build, and Google Chrome. */
export async function open(args = process.env.CHROME_ARGS?.split(';') ?? []) {
  const up = await fetch(origins.clinic + '/api/health').then(r => r.ok, () => false)
  const run = up ? null : await start()
  const browser = await chromium.launch({ channel: 'chrome', args })
  return { browser, close: async () => { await browser.close(); await run?.close() } }
}
/** A person with their own browser: separate cookies, storage and screen. Any page error fails the test. */
export async function person(browser, errors, size = { width: 1440, height: 900 }, options = {}) {
  const context = await browser.newContext({ viewport: size, ...options }), page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => errors.push(`${page.url()} ${e.message}`))
  page.partnerRequests = []
  page.on('request', r => { const o = new URL(r.url()).origin; if (o !== origins.clinic && Object.values(origins).includes(o)) page.partnerRequests.push(r.url()) })
  return page
}
export const click = (page, ...ids) => ids.reduce((p, id) => p.then(() => page.click('#' + id)), Promise.resolve())
export const heading = (page, text) => page.locator('h1', { hasText: text }).first().waitFor()
export async function desk(staff) {
  await click(staff, 'find', 'review', 'allow'); await heading(staff, 'The question is with the dispatcher')
}
/** Reads the one-time code from the clinic screen and types it at the partner's site, as a person would. */
export async function pair(staff, dispatcher) {
  await click(staff, 'make-code')
  await dispatcher.goto(origins.mobility + '/join'); await dispatcher.fill('#code', await staff.locator('.code').innerText()); await click(dispatcher, 'redeem')
  await heading(dispatcher, 'Can Route A arrive earlier')
}
/** Stands in for the model at the network edge. It follows a fixed script. No AI is called and no key is real. */
export async function standIn(page) {
  const seen = []
  await page.route(/^https:\/\/[a-z.]*otari\.ai\/|\/api\/ai\/v1\//, async route => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 200, json: { data: [] }, headers: { 'access-control-allow-origin': '*' } })
    const b = route.request().postDataJSON(), system = String(b.messages[0].content), used = b.messages.slice(b.messages.findLastIndex(m => m.role === 'user')).filter(m => m.role === 'tool')
    const tools = (b.tools ?? []).map(t => t.function.name), who = /You read one current record/.test(system) ? 'partner' : /You read calculated results/.test(system) ? 'reader' : 'desk'
    const ref = JSON.stringify(b.messages).match(/DEMO_[A-Z0-9]{10}/g)?.at(-1); seen.push({ who, tools, to: new URL(route.request().url()).origin, key: route.request().headers().authorization ?? null, text: JSON.stringify(b.messages) })
    if (/refused-key/.test(route.request().headers().authorization ?? '')) return route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, json: { error: { message: 'Invalid API key' } } })
    const text = String(used.at(-1)?.content ?? ''), said = String(b.messages.findLast(m => m.role === 'user').content)
    const own = /^What if Noor/.test(said) ? ['website_try_idea', { says_no: ['Noor'] }] : /ideas/.test(said) ? ['website_suggest_ideas', {}] : /next button/.test(said) ? ['website_open_screen', { screen: 'next_button' }] : /^Open the patients/.test(said) ? ['website_open_screen', { screen: 'people' }] : /Jo need/.test(said) ? ['website_read_person', { person: 'Jo' }] : null
    let call = null, say = ''
    if (who === 'desk') { if (/^Say nothing/.test(b.messages.findLast(m => m.role === 'user').content)) say = ''; else if (/single word: ready/.test(said)) say = 'ready'; else if (own) { if (used.length) say = `Desk says: ${text.slice(0, 200)}`; else call = own } else if (!used.length) call = ['website_read_case', {}]; else if (used.length === 1) call = [tools.find(t => t.includes('ride_agent')), { request: /for Mina/.test(b.messages.findLast(m => m.role === 'user').content) ? `Ride for MINA, reference ${ref}, Jan 7?` : `Current ride offer for reference ${ref}, Jan 7?` }]; else say = `Desk says: ${text.slice(0, 600)}` }
    else if (who === 'partner') { if (!used.length) call = ['website_read_ride_offer', { reference: ref }]; else say = /"arrive":"08:5\d","pickup/.test(text.replaceAll('\\', '')) ? `Offer arrives ${text.replaceAll('\\', '').match(/"arrive":"(08:5\d)","pickup/)[1]}.` : 'No offer has been made.' }
    const message = call ? { role: 'assistant', content: null, tool_calls: [{ index: 0, id: 'call' + seen.length, type: 'function', function: { name: call[0], arguments: JSON.stringify(call[1]) } }] } : { role: 'assistant', content: say }
    const headers = { 'access-control-allow-origin': '*' }, finish = call ? 'tool_calls' : 'stop', chunk = (delta, f) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: b.model, choices: [{ index: 0, delta, finish_reason: f }] })}\n\n`
    return b.stream ? route.fulfill({ headers, contentType: 'text/event-stream', body: chunk(message, null) + chunk({}, finish) + 'data: [DONE]\n\n' })
      : route.fulfill({ headers, json: { id: 'x', object: 'chat.completion', model: b.model, choices: [{ index: 0, message, finish_reason: finish }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } } })
  })
  return seen
}
