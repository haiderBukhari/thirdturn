import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { names, type Person } from '@thirdturn/domain/kit.ts'
import { hhmm } from '@thirdturn/domain/fixture.ts'
import { inputs, type Room } from '@thirdturn/domain/room.ts'
import { Icon, day } from '@thirdturn/ui/ui.tsx'
import type { Send } from '../App.tsx'

export function Conditions({ close, room, now, send, toTesting, live, toPartners }: { live: boolean; toPartners: () => void; close: () => void; room: Room; now: number; send: Send; toTesting: () => void }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    addEventListener('keydown', esc)
    return () => { removeEventListener('keydown', esc); document.getElementById('open-conditions')?.focus({ preventScroll: true }) }
  }, [])
  const f = room.facts, inp = inputs(room, now), off = !!room.receipt
  const toggle = (id: string, label: string, on: boolean, set: (v: boolean) => void) => (
    <label className="switch" htmlFor={id}><span>{label}</span><input id={id} type="checkbox" role="switch" checked={on} disabled={off} onChange={e => set(e.target.checked)} /></label>)
  const time = (id: string, label: string, value: number, set: (v: number) => void) => (
    <label className="switch" htmlFor={id}><span>{label}</span><select id={id} value={value} disabled={off} onChange={e => set(Number(e.target.value))}>{[705, 720, 735, 750, 765, 780, 795, 810].map(t => <option key={t} value={t}>{hhmm(t)}</option>)}</select></label>)
  return (
    <motion.aside className="sheet" ref={ref} tabIndex={-1} aria-label="Conditions" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', duration: .32, bounce: 0 }}>
      <div className="sheethead"><h2>Conditions</h2><button id="close-drawer" className="ghost" aria-label="Close conditions" onClick={close}><Icon name="x" /></button></div>
      <div className="sheetbody">
        <p>Break one thing and watch the schedule recalculate. Any change clears answers already given.</p>
        {off && <p className="flag">This opening is confirmed. Reset the demo to change conditions.</p>}
        <h3>What if the ride arrived at…</h3>
        <label className="slide" htmlFor="whatif"><output>{hhmm(inp.arrive)}</output>
          <input id="whatif" type="range" min={510} max={540} value={inp.arrive} disabled={off} aria-valuetext={hhmm(inp.arrive)} onChange={e => send({ type: 'whatIf', arrive: Number(e.target.value) })} />
          <span><i>08:30</i><i>09:00</i></span></label>
        {room.whatIf && <button id="drawer-clear" onClick={() => send({ type: 'whatIf', arrive: null })}>Clear the what-if</button>}
        <h3>Services on the day</h3>
        {!live && toggle('c-scan', 'Scanner available, January 7', f.scanner7, v => send({ type: 'facts', patch: { scanner7: v } }))}
        {toggle('c-clear', 'Mina cleared by staff', f.clearance, v => send({ type: 'facts', patch: { clearance: v } }))}
        {!live && toggle('c-i14', 'Interpreter, January 14', f.interpreter14, v => send({ type: 'facts', patch: { interpreter14: v } }))}
        {!live && toggle('c-i21', 'Interpreter, January 21', f.interpreter21, v => send({ type: 'facts', patch: { interpreter21: v } }))}
        {time('c-finish', 'Latest expected finish', f.finish, v => send({ type: 'facts', patch: { finish: v } }))}
        {!live && time('c-pickup', 'Ride home leaves', f.pickup, v => send({ type: 'facts', patch: { pickup: v } }))}
        {live && <p className="quiet">The scanner, interpreters and rides belong to partners. Change them at each partner’s own desk, from <button className="text" id="to-partners" onClick={toPartners}>Partners</button>.</p>}
        <h3>Prefers their current date</h3>
        {names.map(n => <div key={n}>{toggle(`c-${n}`, n, room.declines.includes(n), v => send({ type: 'refusal', who: n, on: v }))}</div>)}
        <h3>Things going wrong</h3>
        <label className="switch" htmlFor="c-cut"><span>A booking loses its service</span><select id="c-cut" value={f.interrupted ?? ''} disabled={off} onChange={e => send({ type: 'facts', patch: { interrupted: (e.target.value || null) as Person | null } })}>
          <option value="">None</option>{names.map((n, i) => <option key={n} value={n}>{n}, {day(i + 1)}</option>)}</select></label>
        {toggle('c-lost', 'Lose the reply when staff confirm', room.loseReply, v => send({ type: 'loseReply', on: v }))}
        {!live && <button id="expire" disabled={off || !room.seen || room.expiredNoted} onClick={() => send({ type: 'expire' })}>Expire the ride offer now</button>}
        <p className="quiet">Twelve ready-made scenarios are in <button className="text" id="to-testing" onClick={toTesting}>Testing</button>.</p>
      </div>
    </motion.aside>
  )
}
