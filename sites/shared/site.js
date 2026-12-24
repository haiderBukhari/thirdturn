// Mounts the official runtime, unmodified, in this page's assistant panel. The page works without it.
const status = document.querySelector('#assistant-status'), app = document.querySelector('#agent-app')
const greeting = document.querySelector('#assistant').dataset.greeting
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
      return result
    }
    const needsKey = () => !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === 'demo')
    status.textContent = needsKey() ? 'The assistant needs your own AI provider key. Add it under AI model settings. Everything else on this page works without it.' : 'Connected.'
    if (!needsKey()) { const first = document.querySelector('#ns-msgs .ns-msg.bot'); if (first) first.textContent = greeting }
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
    status.textContent = 'The assistant could not load. You can still use the page directly.'
    console.error('Assistant startup failed', error)
  }
}
// Private pages, such as one patient's own view or a dispatcher's desk, never load an assistant.
if (document.querySelector('#assistant') && ['/', '/app'].includes(location.pathname)) void start() // The page never waits for the assistant.
else document.querySelector('#assistant')?.remove()
