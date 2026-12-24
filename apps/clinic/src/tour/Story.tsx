import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { names } from '@thirdturn/domain/kit.ts'
import { CUTOFF, FACTS, USUAL_ARRIVAL, hhmm } from '@thirdturn/domain/fixture.ts'
import { plan as planOf } from '@thirdturn/domain/schedule.ts'
import { Icon, day, ease } from '@thirdturn/ui/ui.tsx'

const at = (arrive: number) => planOf({ arrive, fresh: true, declines: [], facts: FACTS })
const scenes = [
  { title: 'An appointment is free on January 7', text: 'A patient cancelled. The scanner is free at 09:00 and the specialist at 11:00. Four other people are already booked for later weeks.' },
  { title: 'Nobody can use it, because of ten minutes', text: 'Only Mina is cleared for that day. Check-in closes at 08:50 and Mina’s shuttle arrives at 09:00. So the room stays empty, and everyone keeps waiting.' },
  { title: 'Ask for ten minutes, not a new system', text: 'ThirdTurn finds the smallest change that would help. When staff allow it, the clinic’s agent asks the ride desk’s own agent for that one thing.' },
  { title: 'Then everyone can move up one place', text: 'Mina takes January 7, Bilal takes Mina’s date, and so on. Four people, 28 days less waiting. Each person says yes or no first, and staff confirm once.' }
]
const HOLD = 5600
/** The case in four moves. The dates come from the same solver as the schedule behind it. */
export function Story({ start, close, explore, evaluate }: { start: (play: boolean) => void; close: () => void; explore: () => void; evaluate: () => void }) {
  const box = useRef<HTMLDialogElement>(null), still = useReducedMotion(), [k, setK] = useState(0), [on, setOn] = useState(!still)
  useEffect(() => { box.current?.showModal() }, [])
  useEffect(() => { if (!on) return; if (k === scenes.length - 1) { const id = setTimeout(() => setOn(false), 1200); return () => clearTimeout(id) } const id = setTimeout(() => setK(k + 1), HOLD); return () => clearTimeout(id) }, [on, k])
  const arrive = k < 2 ? USUAL_ARRIVAL : CUTOFF, plan = at(k === 3 ? CUTOFF : USUAL_ARRIVAL), late = arrive - CUTOFF
  const pick = (i: number) => { setOn(false); setK(i) }
  const x = (m: number) => `${(m - 525) / 20 * 100}%`
  return <dialog ref={box} className="tr-story" aria-labelledby="story-title" onClose={close}>
    <div className="tr-scene" aria-hidden="true">
      <div className="tr-clock" data-shown={k > 0}>
        <span className="tr-door" style={{ left: x(CUTOFF) }}><b>08:50</b>check-in closes</span>
        {Array.from({ length: 21 }, (_, i) => 525 + i).map(m => <i key={m} className={m === CUTOFF ? 'cut' : m > CUTOFF && m <= arrive ? 'late' : ''} style={{ left: x(m) }} />)}
        <motion.span className={late ? 'tr-bus late' : 'tr-bus'} initial={false} animate={{ left: x(arrive) }} transition={{ duration: 1.1, ease }}><b>{hhmm(arrive)}</b>Mina’s shuttle</motion.span>
      </div>
      <ol className="tr-days">{[0, 1, 2, 3, 4].map(i => <li key={i} style={{ left: `${10 + i * 20}%` }}><b>{day(i)}</b></li>)}</ol>
      <div className="tr-line">
        <motion.span className="tr-pill none" initial={false} animate={{ left: `${10 + plan.open * 20}%` }} transition={{ duration: .9, ease }}>Empty</motion.span>
        {names.map((n, i) => <motion.span key={n} className="tr-pill" initial={false} animate={{ left: `${10 + plan.slots[i] * 20}%` }} transition={{ duration: .6, ease, delay: k === 3 ? .25 + i * .22 : 0 }}>
          <motion.em initial={false} animate={still ? {} : { y: k === 3 ? [0, -34, 0] : 0 }} transition={{ duration: .6, delay: k === 3 ? .25 + i * .22 : 0 }}>{n}</motion.em></motion.span>)}
      </div>
    </div>
    <div className="tr-words">
      <div className="tr-dots" role="group" aria-label="Parts of the story">{scenes.map((s, i) => <button key={s.title} id={`story-${i + 1}`} type="button" aria-label={`Part ${i + 1}, ${s.title}`} aria-current={i === k ? 'step' : undefined} onClick={() => pick(i)}><i className={i < k ? 'full' : i === k ? on ? 'run' : 'full' : ''} style={{ animationDuration: `${HOLD}ms` }} /></button>)}
        <button id="story-pause" type="button" className="ghost" onClick={() => { if (!on && k === scenes.length - 1) setK(0); setOn(v => !v) }}><Icon name={on ? 'pause' : 'play'} />{on ? 'Pause' : 'Play'}</button></div>
      <AnimatePresence mode="wait" initial={false}><motion.div key={k} className="tr-say" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .2, ease }}>
        <h2 id="story-title">{scenes[k].title}</h2><p>{scenes[k].text}</p></motion.div></AnimatePresence>
      <div className="tr-go"><button id="story-play" type="button" className="primary" onClick={() => start(true)}><b><Icon name="play" />Guided demo</b><span>It plays by itself and stops for your yes</span></button>
        <button id="story-skip" type="button" onClick={explore}><b>Explore freely</b><span>No guide. Every control is yours</span></button>
        <button id="story-tech" type="button" onClick={evaluate}><b>Technical evaluation</b><span>The clinic and what really ran, side by side</span></button></div>
      <p className="tr-alt"><button id="story-guide" type="button" className="text" onClick={() => start(false)}>I’ll click, just show me where</button></p>
      <p className="quiet">Invented people and dates. Scheduling support only, never medical advice.</p>
    </div>
  </dialog>
}
