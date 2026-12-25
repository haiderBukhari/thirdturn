// The assistant itself: ideas, what-ifs, moving around the page, and whose AI account answers. A fixed script stands in for the model.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, before } from 'node:test'
import { click, heading, open, origins, person, standIn } from './helpers.mjs'

let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
const start = async (size, options) => { const p = await person(sys.browser, errors, size, options), seen = await standIn(p); await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open'); await p.locator('body.can-ask').waitFor(); await click(p, 'ask'); return { p, seen } }
const ask = async (p, text) => { await p.fill('#ns-input', text); await p.press('#ns-input', 'Enter') }
const room = p => p.evaluate(async () => (await (await fetch('/api/room')).json()).room)
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const audit = async (p, where) => { await p.waitForTimeout(450); await p.evaluate(axe); return p.evaluate(async w => (await window.axe.run('#assistant', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${w} ${v.id}: ${v.nodes.slice(0, 3).map(n => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join('; ')}`), where) }

test('it suggests ideas, tests a what-if and shows the button, and the case stays as it was', { timeout: 60_000 }, async () => {
  const { p } = await start(), at = (await room(p)).rev
  await p.locator('.ask-ideas button', { hasText: 'Give me ideas' }).click(); const ideas = p.locator('.tc-ideas'); await ideas.waitFor(); assert.match(await ideas.innerText(), /10 minutes earlier[\s\S]*4 people, 28 days/)
  await p.locator('.ask-steps summary', { hasText: /1 step, / }).waitFor()
  assert.equal(await p.locator('.ask-ideas.after button', { hasText: 'Give me ideas' }).count(), 0, 'a question already asked is not offered again')
  await ask(p, 'What if Noor says no?'); const card = p.locator('.tc-idea'); await card.waitFor()
  assert.match((await card.innerText()).replace(/\s+/g, ' '), /4 people sooner, 28 days in total .*3 people sooner, 21 days in total .*Nothing was saved or sent/)
  await ask(p, 'Open the patients'); await p.waitForURL(/people/); assert.ok(await p.locator('#assistant').isVisible())
  await ask(p, 'Show me the next button'); await p.locator('#find.tt-point').waitFor()
  await heading(p, 'January 7 is open'); assert.equal((await room(p)).rev, at, 'nothing was pressed or saved')
  await click(p, 'ns-newchat'); await p.locator('.ask-ideas:not(.after) button', { hasText: 'Give me ideas' }).waitFor(); assert.equal(await p.locator('.tc').count(), 0)
})
test('a visitor switches to their own key and back, and that key never reaches this site', { timeout: 60_000 }, async () => {
  const { p, seen } = await start(), key = 'stand-in-not-a-real-key', leaks = []
  p.on('request', r => { if (Object.values(origins).includes(new URL(r.url()).origin) && (r.url() + JSON.stringify(r.headers()) + (r.postData() ?? '')).includes(key) && !(r.headers().cookie ?? '').includes(key)) leaks.push(r.url()) })
  await p.locator('#ask-ai', { hasText: 'Free AI' }).waitFor(); assert.match(await p.locator('#ai-who').innerText(), /^Gemini 2\.5 Flash through Mozilla Otari/); await click(p, 'ai-change'); await p.locator('#ai-left', { hasText: /left today|Not set up/ }).waitFor()
  await click(p, 'ai-own'); await p.locator('#ns-key').waitFor(); await p.evaluate(() => document.querySelector('#ask').click()); assert.ok(await p.locator('#ns-input').isVisible(), 'Ask goes back from the AI choice to the chat')
  // The official checker looks at the key form first and then for the chat. It presses only a button that names the part it shows, and none that starts with "Back".
  assert.deepEqual([await p.locator('#ai-back').getAttribute('aria-controls'), await p.locator('#ask-chat #ns-input').count(), /^(back|close|cancel)/i.test(await p.locator('#ai-back').textContent())], ['ask-chat', 1, false])
  await click(p, 'ai-change', 'ai-own'); await p.fill('#ns-key', key); await click(p, 'ns-apply'); await p.waitForLoadState()
  await p.locator('#ask-ai', { hasText: 'Your key' }).waitFor(); assert.ok(await p.locator('#assistant').isVisible(), 'the panel is still open after the reload')
  let n = seen.length; await click(p, 'ai-change', 'ai-test'); await p.locator('#ai-test-note.ok', { hasText: 'It works' }).waitFor(); await click(p, 'ai-back')
  await ask(p, 'What does Jo need?'); await p.locator('.tc-person').waitFor()
  assert.ok(seen.length >= n + 3 && seen.slice(n).every(s => s.to !== origins.clinic && s.key === `Bearer ${key}`))
  await click(p, 'ai-change', 'ai-free'); await p.locator('#ask-ai', { hasText: 'Free AI' }).waitFor()
  n = seen.length; await ask(p, 'What does Jo need?'); await p.locator('.tc-person').waitFor(); assert.ok(seen.length > n && seen.slice(n).every(s => s.to === origins.clinic && s.key === null))
  // The key is still saved here until the visitor says to forget it.
  assert.ok((await p.evaluate(() => JSON.stringify(localStorage))).includes(key)); await click(p, 'ai-change', 'ai-own'); await p.selectOption('#ns-profile', { index: 1 }); await click(p, 'ns-apply'); await p.locator('#ask-ai', { hasText: 'Your key' }).waitFor()
  await click(p, 'ai-change', 'ai-forget'); await p.locator('#ask-ai', { hasText: 'Free AI' }).waitFor()
  assert.ok(!(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).includes(key)); assert.deepEqual(leaks, [])
})
test('a used-up allowance or a refused key comes with the button that gets past it', { timeout: 60_000 }, async () => {
  const { p } = await start(); await p.route(/\/api\/ai\/v1\//, r => r.fulfill({ status: 429, contentType: 'text/plain', body: 'Today’s free AI allowance for you on this demo is used up.' }))
  await ask(p, 'What does Jo need?'); await p.locator('.ns-msg.bot', { hasText: 'free AI allowance' }).waitFor(); await p.locator('.ask-help button', { hasText: 'Use my own key' }).click()
  await p.locator('#ns-key').waitFor(); await p.fill('#ns-key', 'refused-key-not-real'); await click(p, 'ns-apply'); await p.locator('#ask-ai', { hasText: 'Your key' }).waitFor()
  await click(p, 'ai-change', 'ai-test'); await p.locator('#ai-test-note.bad', { hasText: 'did not accept it' }).waitFor(); await click(p, 'ai-back')
  await ask(p, 'What does Jo need?'); await p.locator('.ask-help button', { hasText: 'Use the free AI' }).click(); await p.locator('#ask-ai', { hasText: 'Free AI' }).waitFor()
})
test('on a phone it steps aside for what it opened', { timeout: 40_000 }, async () => {
  const { p } = await start({ width: 360, height: 740 }); await ask(p, 'Open the patients'); await p.waitForURL(/people/); await p.locator('.tc-go button').click()
  assert.equal(await p.locator('#assistant').isVisible(), false); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
})
for (const look of ['light', 'dark']) test(`the chat has no WCAG A or AA problem, ${look}`, { timeout: 60_000 }, async () => {
  const { p } = await start({ width: 390, height: 844 }, { colorScheme: look }), bad = await audit(p, 'start')
  await p.evaluate(l => { document.documentElement.dataset.look = l }, look)
  for (const [q, c] of [['Give me ideas', 'suggest'], ['What if Noor says no?', 'idea'], ['What does Jo need?', 'person'], ['Show me the next button', 'go']]) { await ask(p, q); await p.locator('.tc-' + c).last().waitFor(); bad.push(...await audit(p, c)) }
  await click(p, 'ai-change'); bad.push(...await audit(p, 'free')); await click(p, 'ai-own'); bad.push(...await audit(p, 'own'))
  assert.ok(await p.evaluate(() => document.querySelector('#assistant').scrollWidth <= innerWidth)); assert.deepEqual(bad, [])
})
test('no page error', () => assert.deepEqual(errors, []))
