// Mounts the official runtime, unmodified, in this page's assistant panel. The page works without it.
const $ = q => document.querySelector(q), page = () => globalThis.thirdturn
const status = $('#assistant-status'), app = $('#agent-app'), panel = $('#assistant'), greeting = panel.dataset.greeting, more = $('#ask-more')
const make = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k || k === 0)); return n }
const button = (text, run, cls) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', run); return b }
const paths = { idea: 'M7.500 14.500h5M8.500 17h3M10 3a5 5 0 0 0-3 9c.6.500.9 1 .9 1.700h4.200c0-.7.300-1.200.9-1.700a5 5 0 0 0-3-9z', test: 'M7.500 3v5L3.600 14.800A1.500 1.500 0 0 0 4.900 17h10.200a1.500 1.500 0 0 0 1.300-2.200L12.500 8V3M6 3h8M6 12h8', go: 'M4 10h12M11 5l5 5-5 5', ask: 'M8 7.500a2 2 0 1 1 2.800 1.900c-.5.200-.8.700-.8 1.200v.6M10 14v.1M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', write: 'M4 16l.8-3.300L13 4.500 15.500 7l-8.200 8.200zM11.500 6l2.500 2.500' }
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of Object.entries({ class: 'icon', width: 18, height: 18, viewBox: '0 0 20 20', 'aria-hidden': 'true' })) s.setAttribute(k, v); p.setAttribute('d', paths[name]); s.append(p); return s }
const kindOf = text => /^what if/i.test(text) ? 'test' : /idea|plan b|recover/i.test(text) ? 'idea' : /^(show|open)/i.test(text) ? 'go' : /^(write|draft)/i.test(text) ? 'write' : 'ask'
const busy = () => $('#agent-app .ns-inputbar')?.dataset.turnActive === 'true'
const send = text => { const box = $('#ns-input'); if (!box || busy()) return; choose(false); box.value = text; $('#ns-send').click() }

// ---- Suggestions. Large cards before the first question, then a short row of what fits the page now.
const asked = new Set()
const offerIdeas = () => {
  const bar = $('#agent-app .ns-inputbar'); if (!bar) return
  const now = page()?.offer?.(), all = now?.ideas ?? JSON.parse(panel.dataset.ideas), begun = !!$('#ns-msgs .ns-msg.user'), ideas = begun ? all.filter(t => !asked.has(t)).slice(0, 3) : all, old = $('.ask-ideas')
  // Until the first question, the greeting follows the page as well.
  const first = $('#ns-msgs .ns-msg.bot'); if (now && first && document.body.classList.contains('can-ask') && !begun) first.textContent = now.hello
  const key = `${begun}${ideas.join()}`; if (old?.dataset.now === key) return
  const row = make('div', begun ? 'ask-ideas after' : 'ask-ideas', ...ideas.map(text => button('', () => send(text)))); row.dataset.now = key; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Questions you can ask')
  ideas.forEach((text, i) => row.children[i].append(...(begun ? [] : [icon(kindOf(text))]), make('span', '', text)))
  if (old) old.replaceWith(row); else bar.before(row)
  $('#ns-input').placeholder = page() ? 'Ask, test a what-if, or say where to go' : 'Ask a question'
}

// ---- The steps of one question, as they happen. Every line is an event in the runtime's own trace. No reasoning is shown, because none is recorded.
const did = { read_case: 'Read the case', check_plans: 'Worked out who can move', find_shift: 'Looked for the smallest change', try_idea: 'Tested your what-if', suggest_ideas: 'Worked out ideas', read_person: 'Read one patient’s record', read_history: 'Read what happened so far', read_receipt: 'Looked for a receipt', open_screen: 'Opened a screen', read_ride_offer: 'Read the current ride record', read_scan_window: 'Read the current scan window', read_coverage: 'Read the interpreter hours' }
const who = { plan_reader: 'Plan reader took over the calculation', dispatch_reader: 'Mobility desk agent is answering', scan_reader: 'Imaging agent is answering', coverage_reader: 'Interpretation agent is answering' }
const took = ms => ms < 950 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`
let steps = null
const beginSteps = () => { const list = make('ol', 'steps-list'), now = make('p', 'steps-now', make('i'), make('span', '', 'Reading your question')); steps = { box: make('div', 'ask-steps running', list, now), list, now: now.lastChild, rows: new Map(), agents: new Set(), n: 0, at: performance.now() }; steps.box.setAttribute('aria-hidden', 'true'); $('#ns-msgs').append(steps.box); steps.box.scrollIntoView({ block: 'nearest' }) }
const onTrace = ({ detail: e }) => {
  if (!steps || e.phase === 'update') return
  const tool = String(e.tool ?? '').replace(/^website_/, ''), own = e.kind === 'tool' && !/^(agent|remote network|linked network)$/.test(e.toolKind ?? '')
  if (e.kind === 'agent' && e.agent) steps.agents.add(`${e.origin}${e.agent}`)
  const text = own ? did[tool] ?? 'Read a record' : e.kind === 'agent' ? who[e.agent] : e.kind === 'remote_call' ? `Asked ${e.brand ?? 'a partner'}’s own agent, with your yes` : e.kind === 'consent' && e.decision === 'declined' ? 'You said no, so nothing was sent' : null
  if (e.kind === 'model_call') { if (e.phase === 'start') steps.now.textContent = steps.n ? 'Thinking about what it found' : 'Choosing what to read'; return }
  if (!text) return
  const id = e.id ?? `n${e.seq}`; let row = steps.rows.get(id)
  if (!row) { row = make('li', '', make('i'), make('span', '', text), make('small')); steps.rows.set(id, row); steps.list.append(row); steps.n++; steps.now.textContent = `${text}…`; steps.box.scrollIntoView({ block: 'nearest' }) }
  if (e.phase !== 'start') { row.className = e.status === 'error' ? 'bad' : 'done'; row.lastChild.textContent = e.status === 'error' ? 'failed' : e.durationMs !== undefined ? took(e.durationMs) : '' }
}
const endSteps = () => {
  if (!steps) return
  const { box, list, n, agents, at } = steps, whole = took(performance.now() - at); steps = null
  if (!n) return box.remove()
  const all = make('details', 'ask-steps', make('summary', '', make('span', '', `${n} ${n === 1 ? 'step' : 'steps'}${agents.size > 1 ? `, ${agents.size} agents` : ''}, ${whole}`)), list)
  if (page()?.go) all.append(button('See the full trace', () => { page().go('agents'); aside() }, 'text')); box.replaceWith(all)
}
/** Under each answer: what the tools really found, then the records it was read from. */
const showFindings = engine => {
  const from = page()?.sources?.(engine.trace.events), cards = page()?.cards?.() ?? [], last = [...document.querySelectorAll('#ns-msgs .ns-msg.bot:not(.ns-consent,.ns-turn-status)')].at(-1)
  if (!last || last.dataset.shown) return
  last.dataset.shown = 'yes'; const said = last.innerText
  const row = make('p', 'ask-sources'); if (from) row.append(from.length ? 'Based on ' : 'No record was read for this answer.')
  from?.forEach((s, i) => { if (i) row.append(' · '); row.append(button(s.label, () => { dispatchEvent(new CustomEvent('thirdturn:go', { detail: s.view })); aside() })) })
  row.append(button('Copy', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(said); b.textContent = 'Copied' } catch { b.textContent = 'Copying is blocked' } setTimeout(() => { b.textContent = 'Copy' }, 1600) }, 'ask-copy'))
  last.after(...cards, row); offerIdeas(); const list = $('#ns-msgs'), q = [...list.querySelectorAll('.ns-msg.user')].at(-1)
  if (q) list.scrollTop += q.getBoundingClientRect().top - list.getBoundingClientRect().top - 12 // The question stays at the top, with its answer below it.
}
/** A refusal always comes with the button that gets past it. */
const helpAfterError = engine => {
  const last = [...document.querySelectorAll('#ns-msgs .ns-msg.bot')].at(-1); if (!last || !/^⚠️/.test(last.textContent)) return
  const own = usesOwn(engine)
  last.after(make('p', 'ask-help', ...(own ? [button('Check my key', () => choose(true, true)), button('Use the free AI', () => useFree())] : [button('Use my own key', () => choose(true, true)), button('Try again', () => { const q = [...document.querySelectorAll('#ns-msgs .ns-msg.user')].at(-1)?.textContent; if (q) send(q) })]))); offerIdeas()
}

// ---- Which AI answers. The official runtime keeps and uses the visitor's key. This page only says plainly which one is on, and switches back.
const usesOwn = engine => !!engine.byokKey && engine.byokKey !== 'demo' && !engine.publisherFundedLLM
let ai = null // The engine, once it runs.
let ours = false // True while this page, not the runtime, has just opened the key form.
const choose = (on, mine) => {
  const box = $('#ai-panel'); if (box.hidden !== on) { if (on && mine) showMine(true); return }
  box.hidden = !on; panel.classList.toggle('choosing', on); $('#ai-change').setAttribute('aria-expanded', String(on))
  if (!on) showMine(false)
  if (on) { showMine(mine ?? (ai && usesOwn(ai))); void share(); $('#ai-heading').focus() }
}
const showMine = on => { $('#ai-mine').hidden = !on; $('#ai-own').setAttribute('aria-pressed', String(!!on)); $('#ai-free').setAttribute('aria-pressed', String(!on)); const form = $('#agent-app .ns-settings'); if (form && form.open !== !!on) { ours = !!on; form.open = !!on } }
/** How much of today's free share is left, counted by this site's server. */
const share = async () => {
  const r = await fetch('/api/ai').then(x => x.json(), () => null), left = r?.on ? Math.round(r.left * 100) : 0
  const say = $('#ai-left'); say.textContent = !r ? '' : !r.on ? 'Not set up on this copy' : left ? `${left}% of your share left today` : 'Used up for today'; if (r?.on) say.style.setProperty('--left', `${left}%`); say.classList.toggle('low', !!r && left < 10)
}
const useFree = async forget => {
  const keys = await import('./runtime/byok.js'), store = keys.loadByokStore()
  if (forget && store.selectedId) keys.deleteByokProfile(store.selectedId)
  keys.selectByokProfile(''); keys.saveTabByokSetup(null); location.reload()
}
const showAi = engine => {
  ai = engine; const own = usesOwn(engine), line = ($('#ns-in-use')?.textContent ?? '').replace(/^In use: /, '')
  // The free AI is named in full: the gateway that runs it and the model that answers.
  const model = String(engine.top?.network?.config?.llm_config?.model_name ?? '').split('/').at(-1).split('-').map(w => w[0]?.toUpperCase() + w.slice(1)).join(' '), free = `${model} through Mozilla Otari`
  $('#ai-who').replaceChildren(...(own ? [make('b', '', 'Your key'), make('small', '', line)] : engine.publisherFundedLLM ? [make('b', '', free), make('small', '', 'Free AI, paid by this site')] : ['No AI key yet'])); $('#ai-free-name').textContent = `${free}. `
  $('#ask-ai').dataset.own = String(own); $('#ai-now').hidden = !own; $('#ai-now-text').textContent = line
}
$('#ai-change')?.addEventListener('click', () => choose($('#ai-panel').hidden)); $('#ai-back')?.addEventListener('click', () => { choose(false); $('#ns-input')?.focus() })
$('#ai-own')?.addEventListener('click', () => { showMine(true); $('#ns-key')?.focus() })
$('#ai-free')?.addEventListener('click', () => { if (ai && usesOwn(ai)) return void useFree(); showMine(false); choose(false); $('#ns-input')?.focus() })
$('#ai-forget')?.addEventListener('click', () => void useFree(true))
$('#ai-test')?.addEventListener('click', async e => {
  const b = e.currentTarget, note = $('#ai-test-note'), at = performance.now(), { llm, network } = ai.top
  b.disabled = true; note.textContent = 'Asking your provider for one word…'; note.className = ''
  try { await llm.chat({ model: ai.modelOverride || network.config.llm_config.model_name, messages: [{ role: 'user', content: 'Reply with the single word: ready' }], origin: location.host }); note.textContent = `It works. Your provider answered in ${took(performance.now() - at)}.`; note.className = 'ok' }
  catch (x) { note.textContent = `Your provider did not accept it: ${String(x.message).slice(0, 180)}`; note.className = 'bad' }
  b.disabled = false
})
// The runtime opens its own settings when it needs a key. The panel around them has to open too.
app?.addEventListener('toggle', e => { if (!e.target.matches?.('.ns-settings')) return; const mine = ours; ours = false; if (e.target.open && !mine && $('#ai-panel').hidden) choose(true, true) }, true)
// Saving a key reloads the page. The panel comes back where it was.
addEventListener('pagehide', () => { try { if (document.body.classList.contains('asking')) sessionStorage.setItem('tt-asking', '1'); else sessionStorage.removeItem('tt-asking') } catch { /* Private windows may refuse. */ } })
const again = () => { try { return sessionStorage.getItem('tt-asking') === '1' } catch { return false } }

let call // The live call, when this site offers one.
const open = on => { if (!on) call?.end() // Closing the panel hangs up. Nothing listens out of sight.
  document.body.classList.toggle('asking', on); if (!on) choose(false); document.querySelector('#ask')?.setAttribute('aria-expanded', String(on)) }
let waiting = '' // A question asked before the assistant was ready.
addEventListener('thirdturn:ask', e => {
  const on = !!e.detail || panel.classList.contains('choosing') || !document.body.classList.contains('asking') // From the AI choice, Ask goes back to the chat.
  choose(false); open(on)
  if (on) (document.querySelector('#ns-input') ?? document.querySelector('#assistant-heading'))?.focus()
  if (e.detail) { if (ai) send(e.detail); else waiting = e.detail }
})
addEventListener('thirdturn:close', () => open(false))
/** Where the panel covers the page, it steps aside so that what it opened can be seen. */
const aside = () => { if (!matchMedia('(min-width: 1280px)').matches || panel.classList.contains('wide')) { panel.classList.remove('wide'); $('#ask-wide').setAttribute('aria-pressed', 'false'); if (!matchMedia('(min-width: 1280px)').matches) open(false) } }
addEventListener('thirdturn:aside', aside)
$('#ask-wide')?.addEventListener('click', e => { const on = panel.classList.toggle('wide'); e.currentTarget.setAttribute('aria-pressed', String(on)) })
document.querySelector('#ask-close')?.addEventListener('click', () => { open(false); document.querySelector('#ask')?.focus() })
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('asking') && !document.querySelector('dialog[open]')) { open(false); document.querySelector('#ask')?.focus() } })
const back = () => { if (document.activeElement === document.body || !document.activeElement) document.querySelector('#ns-input')?.focus() }

export async function start() {
  const base = new URL('./', import.meta.url).href
  try {
    const { boot } = await import('./runtime/index.js')
    const { engine } = await boot(app, { originUrl: base, sandboxWorkerUrl: new URL('runtime/sandbox-worker.js', base).href })
    const ask = engine.onConsent
    // The runtime's own consent card decides. The page is only told the answer, so its record matches.
    engine.onConsent = async info => {
      if (globalThis.thirdturn?.blocks?.(info)) return 'decline'
      const answer = ask(info), card = [...document.querySelectorAll('#ns-msgs .ns-consent')].at(-1), title = card?.querySelector('.ns-consent-title')
      if (title) { card.setAttribute('role', 'group'); card.setAttribute('aria-label', title.textContent); if (!document.activeElement || document.activeElement === document.body || app.contains(document.activeElement)) { title.tabIndex = -1; title.focus() } requestAnimationFrame(() => card.scrollIntoView({ block: 'nearest' })) }
      dispatchEvent(new Event('thirdturn:permission'))
      const picked = await answer, decision = picked === 'always' ? 'allow' : picked // Permission here is for one contact.
      back(); dispatchEvent(new Event('thirdturn:permitted'))
      try { return await globalThis.thirdturn?.onConsent?.(info, decision) ?? decision } catch { return 'decline' } // If the yes cannot be recorded, nothing is contacted.
    }
    // A model can finish without a word. The panel would show nothing, so say what happened.
    const turn = engine.runTurn.bind(engine)
    let aloud = false
    engine.runTurn = async (text, ...rest) => {
      // Long answers are hard to listen to. The chat still shows the visitor's own words.
      const args = [aloud ? `${text}\n\n(Asked aloud on a call. Answer in at most two short sentences that are easy to listen to. Skip codes and revision numbers unless asked.)` : text, ...rest]; aloud = false
      let result
      page()?.cards?.(); asked.add(String(text).trim()); document.querySelector('.ask-ideas')?.classList.add('off'); beginSteps()
      try { result = await turn(...args) } catch (e) { dispatchEvent(new CustomEvent('thirdturn:reply', { detail: '' })); setTimeout(() => helpAfterError(engine), 60); throw e } finally { endSteps() }
      if (!String(result.text ?? '').trim() && !result.presentation) {
        result.text = 'The model sent an empty reply, so there is nothing to show. No booking was changed. Please ask again.'
        const said = engine.history.at(-1); if (said?.role === 'assistant') said.content = result.text
      }
      dispatchEvent(new CustomEvent('thirdturn:reply', { detail: String(result.text ?? '') }))
      setTimeout(() => showFindings(engine), 60) // After the runtime has drawn the answer.
      return result
    }
    const needsKey = () => !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === 'demo')
    status.textContent = needsKey() ? 'Needs your own AI key' : 'Ready'
    if (!needsKey()) { const first = document.querySelector('#ns-msgs .ns-msg.bot'); if (first) first.textContent = greeting }
    else choose(true, true)
    showAi(engine); engine.trace.addEventListener('event', onTrace)
    const connected = document.querySelector('#agent-app .ns-action-list')?.closest('details'); if (connected) more.append(connected) // Kept, one step away.
    if (!needsKey()) document.body.classList.add('can-ask')
    offerIdeas(); addEventListener('thirdturn:room', offerIdeas)
    globalThis.thirdturnAssistant = { engine, needsKey }
    $('#ns-newchat').addEventListener('click', () => { asked.clear(); offerIdeas(); $('#ns-input').focus() })
    if (again()) open(true)
    if (waiting) { send(waiting); waiting = '' }
    if (globalThis.MediaRecorder && navigator.mediaDevices && (await fetch('/api/voice').then(r => r.json(), () => ({}))).on) {
      const { setUpCall } = await import('./call.js')
      // A spoken question takes the same road as a typed one, so the chat keeps the full written record.
      call = setUpCall({ site: document.querySelector('#assistant').dataset.site, ask: text => new Promise(done => {
        addEventListener('thirdturn:reply', e => done(e.detail), { once: true })
        aloud = true; document.querySelector('#ns-input').value = text; document.querySelector('#ns-send').click()
      }) })
    }
    dispatchEvent(new Event('thirdturn:assistant'))
  } catch (error) {
    status.textContent = 'Not available'; document.querySelector('.ask-purpose').textContent = 'The assistant could not load. Everything else on this page still works.'
    console.error('Assistant startup failed', error)
  }
}
// Private pages, such as one patient's own view or a dispatcher's desk, never load an assistant.
if (document.querySelector('#assistant') && ['/', '/app'].includes(location.pathname)) void start() // The page never waits for the assistant.
else document.querySelector('#assistant')?.remove()
