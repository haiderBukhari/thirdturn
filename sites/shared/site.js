// Mounts the official runtime, unmodified, in this page's assistant panel. The page works without it.
const status = document.querySelector('#assistant-status'), app = document.querySelector('#agent-app')
const greeting = document.querySelector('#assistant').dataset.greeting
const more = document.querySelector('#ask-more')
// The runtime opens its own settings when it needs a key. The drawer around them has to open too.
app?.addEventListener('toggle', e => { if (e.target.matches?.('.ns-settings') && e.target.open) more.open = true }, true)
/** Questions to press, for anyone who does not know what to ask. They go through the same box as typed ones. */
const offerIdeas = () => {
  const now = globalThis.thirdturn?.offer?.(), ideas = now?.ideas ?? JSON.parse(document.querySelector('#assistant').dataset.ideas), old = document.querySelector('.ask-ideas')
  // Until the first question, the greeting follows the page as well.
  const first = document.querySelector('#ns-msgs .ns-msg.bot'); if (now && first && document.body.classList.contains('can-ask') && !document.querySelector('#ns-msgs .ns-msg.user')) first.textContent = now.hello
  if (old?.dataset.now === ideas.join()) return
  const row = document.createElement('div'); row.className = 'ask-ideas'; row.dataset.now = ideas.join(); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Questions you can ask')
  row.append(...ideas.map(text => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text
    b.addEventListener('click', () => { document.querySelector('#ns-input').value = text; document.querySelector('#ns-send').click() }); return b }))
  if (old) old.replaceWith(row); else document.querySelector('#agent-app .ns-inputbar').before(row)
  document.querySelector('#ns-input').placeholder = 'Ask a question'
}
/** Under each answer: the records it was read from, taken from the runtime's trace. */
const showSources = engine => {
  const from = globalThis.thirdturn?.sources?.(engine.trace.events), last = [...document.querySelectorAll('#ns-msgs .ns-msg.bot')].at(-1)
  if (!from || !last || last.nextElementSibling?.matches('.ask-sources')) return
  const row = document.createElement('p'); row.className = 'ask-sources'; row.append(from.length ? 'Based on ' : 'No record was read for this answer.')
  from.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.label; b.addEventListener('click', () => dispatchEvent(new CustomEvent('thirdturn:go', { detail: s.view }))); if (i) row.append(' · '); row.append(b) })
  last.after(row); row.scrollIntoView({ block: 'nearest' })
}
let call // The live call, when this site offers one.
const open = on => { if (!on) call?.end() // Closing the panel hangs up. Nothing listens out of sight.
  document.body.classList.toggle('asking', on); document.querySelector('#ask')?.setAttribute('aria-expanded', String(on)) }
addEventListener('thirdturn:ask', () => { const on = !document.body.classList.contains('asking'); open(on); if (on) (document.querySelector('#ns-input') ?? document.querySelector('#assistant-heading'))?.focus() })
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
      try { result = await turn(...args) } catch (e) { dispatchEvent(new CustomEvent('thirdturn:reply', { detail: '' })); throw e }
      if (!String(result.text ?? '').trim() && !result.presentation) {
        result.text = 'The model sent an empty reply, so there is nothing to show. No booking was changed. Please ask again.'
        const said = engine.history.at(-1); if (said?.role === 'assistant') said.content = result.text
      }
      dispatchEvent(new CustomEvent('thirdturn:reply', { detail: String(result.text ?? '') }))
      setTimeout(() => showSources(engine), 60) // After the runtime has drawn the answer.
      return result
    }
    const needsKey = () => !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === 'demo')
    status.textContent = needsKey() ? 'Needs your own AI key' : 'Ready'
    if (!needsKey()) { const first = document.querySelector('#ns-msgs .ns-msg.bot'); if (first) first.textContent = greeting }
    else more.open = true
    offerIdeas()
    const connected = document.querySelector('#agent-app .ns-action-list')?.closest('details'); if (connected) more.append(connected) // Kept, one step away.
    if (!needsKey()) document.body.classList.add('can-ask')
    offerIdeas(); addEventListener('thirdturn:room', offerIdeas)
    globalThis.thirdturnAssistant = { engine, needsKey }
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
