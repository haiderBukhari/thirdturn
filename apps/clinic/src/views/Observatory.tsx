import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Room } from '@thirdturn/domain/room.ts'
import { Facts, Head, ease } from '@thirdturn/ui/ui.tsx'
import { LIVE } from '../desk.ts'
import { kinds, merged, useRows, type Kind, type Row } from '../trace.ts'
import type { Ev } from './Runtime.tsx'
import './observatory.css'

export type Mode = 'clinic' | 'agents' | 'split'
export const Modes = ({ mode, set }: { mode: Mode; set: (m: Mode) => void }) => <div className="seg ob-modes" role="group" aria-label="What to show">
  {([['clinic', 'Clinic', 'Clinic view'], ['agents', 'Agents', 'Agents, live view'], ['split', 'Split', 'Split view, both at once']] as const).map(([m, t, l]) => <button key={m} id={`mode-${m}`} aria-label={l} aria-pressed={mode === m} onClick={() => set(m)}>{t}</button>)}</div>

const took = (ms?: number) => ms === undefined ? '' : ms < 1 ? '<1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const text = (v: unknown) => typeof v === 'string' ? v : JSON.stringify(v, null, 2)
function useRuntime(): Ev[] {
  const [, draw] = useState(0), get = () => (globalThis as unknown as { thirdturnAssistant?: { engine: { trace: EventTarget & { events: Ev[] } } } }).thirdturnAssistant?.engine.trace
  useEffect(() => {
    let bus = get(), wait = 0
    const on = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => draw(n => n + 1)) }, ready = () => { bus?.removeEventListener('event', on); bus = get(); bus?.addEventListener('event', on); on() }
    ready(); addEventListener('thirdturn:assistant', ready)
    return () => { bus?.removeEventListener('event', on); removeEventListener('thirdturn:assistant', ready); cancelAnimationFrame(wait) }
  }, [])
  return get()?.events ?? []
}
const One = ({ r, fresh }: { r: Row; fresh: boolean }) => <motion.li initial={fresh ? { opacity: 0, x: -8 } : false} animate={{ opacity: 1, x: 0 }} transition={{ duration: .25, ease }}>
  <details className={`ob-row ob-${r.kind}${r.ok ? '' : ' ob-bad'}`}><summary><time>{clock.format(r.at)}</time><span className="ob-kind">{kinds[r.kind]}</span><span className="ob-what"><b>{r.title}</b><small>{r.who}</small></span><span className="ob-ms">{took(r.ms)}</span></summary>
    <div className="ob-more"><Facts rows={[['Done by', r.who], ...r.facts, ...(r.ms === undefined ? [] : [['Took', took(r.ms)] as [string, string]])]} />
      {(r.input !== undefined || r.output !== undefined) && <div className="ob-io">{r.input !== undefined && <div><h3>Input</h3><pre tabIndex={0} aria-label="Input">{text(r.input)}</pre></div>}{r.output !== undefined && r.output !== null && <div><h3>Output</h3><pre tabIndex={0} aria-label="Output">{text(r.output)}</pre></div>}</div>}</div></details></motion.li>

/** Everything that ran, newest first. A row exists only because the thing it describes happened. */
export function Feed({ room, dock }: { room: Room; dock?: boolean }) {
  const all = merged(room, useRows(), useRuntime()), [only, setOnly] = useState<Kind | null>(null), start = useRef(new Set(all.map(r => r.id))).current
  const shown = (only ? all.filter(r => r.kind === only) : all).slice().reverse()
  return <div className={dock ? 'ob-feed ob-small' : 'ob-feed'}>
    <div className="ob-kinds" role="group" aria-label="Show one kind"><button id="kind-all" aria-pressed={!only} onClick={() => setOnly(null)}>Everything<small>{all.length}</small></button>
      {(Object.keys(kinds) as Kind[]).map(k => <button key={k} id={`kind-${k}`} className={`ob-${k}`} aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}><i aria-hidden="true" />{kinds[k]}<small>{all.filter(r => r.kind === k).length}</small></button>)}</div>
    {shown.length ? <ol className="ob-list" aria-label="What happened, newest first">{shown.map(r => <One key={r.id} r={r} fresh={!start.has(r.id)} />)}</ol>
      : <p className="empty">{only === 'model' || only === 'agent' ? LIVE ? 'No AI has run yet. The steps so far were done by people and by the scheduling code. Press Ask to put a question to the agents.' : 'This copy has no AI model connected, so there is nothing to show.' : 'Nothing of this kind has happened yet.'}</p>}
  </div>
}
export const Observatory = ({ room }: { room: Room }) => <div className="work wide in-narrow">
  <Head title="Live agent view" sub="Every step as it really ran: people, calculations, requests between sites and AI. Open a row to see what went in and what came out." />
  <Feed room={room} />
  <p className="quiet">{LIVE ? 'Times are measured where each step ran. Private codes, links and patient answers are never copied here. The AI’s inner reasoning is not recorded. Request rows clear when you reset or reload.' : 'This copy runs on one page, so it makes no web requests and its partners are simulated.'}</p></div>
