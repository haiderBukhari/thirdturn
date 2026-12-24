import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Icon } from '@thirdturn/ui/ui.tsx'

/** Plays a section by itself while someone is looking at it. The first touch hands it over for good, until they press Play. */
export function useAuto(box: RefObject<HTMLElement | null>, next: () => void, wait: number, first = wait) {
  const still = useReducedMotion(), near = useInView(box, { amount: .45 }), [on, setOn] = useState(!still), [awake, setAwake] = useState(!document.hidden), run = useRef(next), begun = useRef(false)
  run.current = next
  useEffect(() => { const f = () => setAwake(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  const playing = on && near && awake, [beat, setBeat] = useState(0)
  useEffect(() => { if (!playing) return; const id = setTimeout(() => { begun.current = true; run.current(); setBeat(b => b + 1) }, begun.current ? wait : first); return () => clearTimeout(id) }, [playing, beat, wait])
  return { on, playing, beat, wait: begun.current ? wait : first, stop: () => setOn(false), toggle: () => { begun.current = true; if (!on) { run.current(); setBeat(b => b + 1) } setOn(v => !v) } }
}
export const PlayButton = ({ id, auto, what }: { id: string; auto: ReturnType<typeof useAuto>; what: string }) =>
  <button id={id} type="button" className="autoplay" aria-label={`${auto.on ? 'Pause' : 'Play'} ${what}`} onClick={auto.toggle}><Icon name={auto.on ? 'pause' : 'play'} />{auto.on ? 'Pause' : 'Play'}</button>
/** Shows how long until the section moves on. */
export const Countdown = ({ auto }: { auto: ReturnType<typeof useAuto> }) => auto.playing ? <i key={auto.beat} className="count" style={{ animationDuration: `${auto.wait}ms` }} /> : null
