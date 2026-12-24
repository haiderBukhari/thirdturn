import { useEffect, useState } from 'react'
import { tools } from '@thirdturn/domain/tools.ts'
import { Chip, Facts, Icon, Section } from '@thirdturn/ui/ui.tsx'
import './insights.css'

/** The fields this page reads from the official runtime's trace. See runtime/trace.js. */
export interface Ev {
  seq: number; phase: string; kind: string; id?: string; parent?: string | null; status?: string; startedAt?: number; durationMs?: number; t?: number; wall: number
  input?: string; answerPreview?: string; error?: string; agent?: string; tool?: string; toolKind?: string; origin?: string; peerOrigin?: string; brand?: string; decision?: string; responsePreview?: string
}
interface Engine { publisherFundedLLM?: boolean; byokKey?: string; trace: EventTarget & { events: Ev[] } }
export interface Step { key: string; kind: 'Agent' | 'Tool' | 'Permission' | 'Partner' | 'Problem'; text: string; note?: string; ms?: number; from?: number; bad?: boolean }
export interface Turn { key: string; question: string; aloud: boolean; answer: string; cut: boolean; error: string; running: boolean; ms?: number; wall: number; models: number; modelMs: number; steps: Step[] }

const agentName: Record<string, string> = { clinic_desk: 'Clinic assistant', plan_reader: 'Plan reader', dispatch_reader: 'Mobility desk agent', scan_reader: 'Imaging agent', coverage_reader: 'Interpretation agent' }
const bare = (s = '') => s.replace(/^website_/, ''), PREVIEW = 300 // The runtime keeps this many characters of an answer.

/** Turns the raw trace into one readable list per question. It only regroups what the trace holds, and leaves out what it does not know. */
export function turnsOf(events: Ev[]): Turn[] {
  const spans = new Map<string, Ev>(), items: Ev[] = []
  for (const e of events) {
    if (e.phase === 'update') continue
    const was = e.id ? spans.get(e.id) : undefined
    if (was) Object.assign(was, e, { seq: was.seq, wall: was.wall }); else { const copy = { ...e }; items.push(copy); if (e.id) spans.set(e.id, copy) }
  }
  const top = (e: Ev): Ev | undefined => { let at: Ev | undefined = e; for (let i = 0; at && at.kind !== 'run' && i < 40; i++) at = at.parent ? spans.get(at.parent) : undefined; return at }
  return items.filter(e => e.kind === 'run').map(run => {
    const mine = items.filter(e => e !== run && top(e) === run), models = mine.filter(e => e.kind === 'model_call'), steps: Step[] = []
    const add = (e: Ev, s: Omit<Step, 'key' | 'ms' | 'from'>) => { const at = e.startedAt ?? e.t; steps.push({ key: `${e.seq}`, ms: e.durationMs, from: at !== undefined && run.startedAt !== undefined ? at - run.startedAt : undefined, ...s, ...(e.status === 'error' ? { bad: true, note: e.error ?? 'It failed.' } : {}) }) }
    for (const e of mine) {
      if (e.kind === 'agent') { const name = agentName[e.agent ?? ''] ?? e.agent ?? 'An agent', far = e.origin && run.origin && e.origin !== run.origin; add(e, { kind: 'Agent', text: far ? `${name} worked on the partner’s side` : e.parent === run.id ? `${name} took the question` : `${name} was asked`, note: far ? e.origin : undefined }) }
      else if (e.kind === 'tool' && !/^(agent|remote network|linked network)$/.test(e.toolKind ?? '')) { const known = tools.find(t => t.name === bare(e.tool)); add(e, { kind: 'Tool', text: `Ran ${bare(e.tool)}`, note: known?.about }) }
      else if (e.kind === 'consent') add(e, { kind: 'Permission', text: e.decision === 'declined' ? 'Permission was not given' : `Permission: ${e.decision ?? 'not recorded'}`, note: e.decision === 'declined' ? `${e.peerOrigin ?? 'The partner'} was not contacted.` : e.peerOrigin })
      else if (e.kind === 'remote_fetch') add(e, { kind: 'Partner', text: 'Loaded the partner’s published agent', note: e.peerOrigin })
      else if (e.kind === 'remote_call') add(e, { kind: 'Partner', text: `Asked ${e.brand ?? 'a partner'}, with permission`, note: `${e.peerOrigin ?? 'Its own site'}. The runtime does this only after a yes on the permission card.` })
      else if (e.kind === 'model_call' && e.status === 'error') add(e, { kind: 'Problem', text: 'The AI model did not answer', bad: true })
    }
    const [question, ...rest] = (run.input ?? '').split('\n\n(Asked aloud'), answer = run.answerPreview ?? ''
    return { key: `${run.seq}`, question, aloud: rest.length > 0, answer, cut: answer.length >= PREVIEW, error: run.status === 'error' ? run.error ?? 'It failed.' : '', running: run.status === 'running', ms: run.durationMs, wall: run.wall, models: models.length, modelMs: models.reduce((n, m) => n + (m.durationMs ?? 0), 0), steps }
  })
}
const took = (ms?: number) => ms === undefined ? '' : ms < 1 ? 'under 1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

function One({ t }: { t: Turn }) {
  const whole = t.ms ?? 0
  return <ol className="in-trace">
    <li className="in-ask"><b>Question</b><p>{t.question || 'No text was recorded.'}{t.aloud && <span>Asked on a call</span>}</p></li>
    {t.steps.map(s => <li key={s.key} className={s.bad ? 'in-bad' : ''}><b>{s.kind}</b><p>{s.text}{s.bad && s.kind !== 'Problem' && ', which failed'}{s.note && <span>{s.note}</span>}</p>
      <div className="in-took">{whole > 0 && s.ms !== undefined && s.from !== undefined && <i aria-hidden="true"><i style={{ left: `${Math.min(98, s.from / whole * 100)}%`, width: `${Math.max(2, Math.min(100, s.ms / whole * 100))}%` }} /></i>}<span>{took(s.ms)}</span></div></li>)}
    <li className={t.error ? 'in-bad in-reply' : 'in-reply'}><b>{t.error ? 'Problem' : 'Answer'}</b><p>{t.running ? 'Still working on it.' : t.error || t.answer || 'The runtime recorded no answer text.'}{t.cut && '…'}
      {t.cut && <span>The trace keeps the first {PREVIEW} characters. The full answer is in the Ask panel.</span>}{t.models > 0 && <span>{t.models} {t.models === 1 ? 'model call' : 'model calls'}, {took(t.modelMs)} waiting for the model</span>}</p><div className="in-took"><span>{took(t.ms)}</span></div></li></ol>
}

/** Read straight from the official runtime's own trace. Nothing here is written by this page. `offline` is the copy that has no model. */
export function Runtime({ offline = false }: { offline?: boolean }) {
  const get = () => (globalThis as unknown as { thirdturnAssistant?: { engine: Engine } }).thirdturnAssistant
  const [, draw] = useState(0)
  useEffect(() => {
    let bus = get()?.engine.trace, wait = 0
    const on = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => draw(n => n + 1)) }
    const ready = () => { bus?.removeEventListener('event', on); bus = get()?.engine.trace; bus?.addEventListener('event', on); on() }
    if (bus) bus.addEventListener('event', on); else addEventListener('thirdturn:assistant', ready)
    const id = setInterval(on, 2000) // A key saved in the settings does not raise an event.
    return () => { bus?.removeEventListener('event', on); removeEventListener('thirdturn:assistant', ready); clearInterval(id); cancelAnimationFrame(wait) }
  }, [])
  const a = get(), turns = turnsOf(a?.engine.trace.events ?? []).slice(-8).reverse(), [latest, ...older] = turns
  const own = a?.engine.byokKey && a.engine.byokKey !== 'demo', funded = a?.engine.publisherFundedLLM && !own
  return <Section title="What the agents did for your last question" note={turns.length ? 'From the official runtime’s own trace' : undefined}>
    {latest ? <><One key={latest.key} t={latest} />
      {older.length > 0 && <div className="in-older"><h3>Earlier questions</h3>{older.map(t => <details key={t.key}><summary><span>{t.question || 'Question without text'}</span><small>{clock.format(t.wall)}{t.ms !== undefined && `, ${took(t.ms)}`}</small></summary><One t={t} /></details>)}</div>}</>
      : <div className="empty in-none"><p><b>The AI has not been asked anything yet.</b> What happened so far was done by people and by the scheduling code. {offline && !a ? 'This copy has no AI model connected. In the live system, each question you ask appears here step by step.' : 'Ask a question and each step appears here: the agent, its tools, your permission and the answer.'}</p>
        {!offline && <button id="ask-first" onClick={() => dispatchEvent(new Event('thirdturn:ask'))}><Icon name="ask" size={14} />Ask a question</button>}</div>}
    <details><summary>Model and account</summary>{offline && !a ? <Facts rows={[['Connection', 'Not connected in this copy'], ['Gateway', 'Hosted Otari, in the live system'], ['Model', 'google/gemini-2.5-flash, in the live system'], ['Key', 'None stored, none asked for']]} />
      : <><Facts rows={[['Runtime', a ? 'Official browser runtime, running' : 'Loading'], ['Gateway', 'Hosted Otari'], ['Default model', 'google/gemini-2.5-flash'], ['Account', <Chip key="k" tone={funded || own ? 'ok' : 'warn'}>{funded ? 'This site pays' : own ? 'Your own key' : 'No key yet'}</Chip>], ['Model calls', turns.reduce((n, t) => n + t.models, 0)]]} />
        <p>{funded ? 'Requests go through the clinic’s own server, which holds the key. It is never sent to this browser.' : own ? 'Your key goes from this browser straight to the gateway you chose. The clinic server never receives it.' : 'The tools work without a model. To ask in your own words, press Ask and add your own key under AI model settings.'}</p></>}</details>
  </Section>
}
