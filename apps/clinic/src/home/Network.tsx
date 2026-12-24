import { motion, useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import { names, type Person } from '@thirdturn/domain/kit.ts'
import { CUTOFF, USUAL_ARRIVAL, hhmm } from '@thirdturn/domain/fixture.ts'
import type { Plan } from '@thirdturn/domain/schedule.ts'
import { day, ease } from '@thirdturn/ui/ui.tsx'

const FIRST = 510, STEP = 12, LINE = (CUTOFF - FIRST) * STEP // One minute is 12 pixels, so lateness is a real distance.
const minutes = Array.from({ length: 31 }, (_, i) => FIRST + i), stops = [0, 1, 2, 3, 4], at = [17, 36, 55, 74, 93]
const small = matchMedia('(max-width: 860px)')
export const useSmall = () => useSyncExternalStore(f => { small.addEventListener('change', f); return () => small.removeEventListener('change', f) }, () => small.matches)
export function useSize(box: RefObject<HTMLElement | null>, first: [number, number]) {
  const [size, set] = useState(first)
  useEffect(() => { const o = new ResizeObserver(([e]) => set([e.contentRect.width, e.contentRect.height])); o.observe(box.current!); return () => o.disconnect() }, [])
  return size
}
/** Why each date can work once the person in front has moved. The facts are the demo clinic's own. */
const fits: Record<Person, string> = { Mina: 'Ride, scan and specialist all fit', Bilal: 'Cleared from this date', Jo: 'Interpreter is available', Noor: 'Caregiver is free' }

/** Lifts a person over the line when their date changes, and never when the page opens. */
function Hop({ to, delay, sideways, children }: { to: number; delay: number; sideways: boolean; children: ReactNode }) {
  const [em, move] = useAnimate<HTMLElement>(), was = useRef(to), still = useReducedMotion()
  useEffect(() => { if (was.current === to) return; was.current = to; if (!still) void move(em.current, sideways ? { x: [0, 26, 0] } : { y: [0, -54, 0] }, { duration: .5, ease: 'easeInOut', delay }) }, [to])
  return <em ref={em}>{children}</em>
}
/** The picture is the calculation: the ruler sets the arrival, and everything to its right is what the solver returned for it. */
export function Network({ arrive, plan, set }: { arrive: number; plan: Plan; set: (m: number) => void }) {
  const phone = useSmall(), late = arrive - CUTOFF, any = plan.earlier > 0, y = (arrive - FIRST) * STEP
  const box = useRef<HTMLDivElement>(null), [wide] = useSize(box, [900, 372]), road = useRef<HTMLDivElement>(null), [long] = useSize(road, [126, 372]), gate = long - 14
  const who = (stop: number) => names.find((_, i) => plan.slots[i] === stop)
  const spot = (stop: number) => phone ? { left: '118px', top: `${stop * 82}px` } : { left: `${at[stop]}%`, top: '0px' }
  const x = (stop: number) => at[stop] / 100 * wide
  const wait = (n: Person) => Math.max(0, plan.route.findIndex(h => h.person === n)) * .13
  return (
    <div className="net">
      <div className="ruler">
        {minutes.map(m => <i key={m} className={`${m > arrive ? 'won' : ''} ${m === CUTOFF ? 'cut' : ''}`} style={phone ? { left: `${(m - FIRST) / 30 * 100}%` } : { top: (m - FIRST) * STEP }} />)}
        <output htmlFor="arrival" className={late > 0 ? 'late' : ''} style={phone ? { left: `${(arrive - FIRST) / 30 * 100}%`, translate: `${-(arrive - FIRST) / 30 * 100}% 0` } : { top: y }}>{hhmm(arrive)}</output>
        <input id="arrival" type="range" min={FIRST} max={USUAL_ARRIVAL} value={arrive} aria-label="Shuttle arrival time" aria-valuetext={`${hhmm(arrive)}, ${late > 0 ? `${late} ${late === 1 ? 'minute' : 'minutes'} after check-in closes` : 'in time for check-in'}`} onChange={e => set(Number(e.target.value))} />
        <span className="cutlabel">{phone ? '08:50 check-in closes' : <>Check-in<br />closes 08:50</>}</span>
        {late > 0 && phone && <span className="gapline" style={{ left: `${(CUTOFF - FIRST) / 30 * 100}%`, width: `${late / 30 * 100}%` }} />}
      </div>
      <div className="shuttle" ref={road} aria-hidden="true">{!phone && <><svg width={long} height="372">
        {late > 0 ? <><path d={`M0 ${y}H${gate}`} className="stopped" /><path d={`M${gate} ${y}V${LINE + 8}`} className="gap" /><circle cx={gate} cy={y} r="6" /></>
          : <path d={`M0 ${y}C${long * .56} ${y} ${long * .44} ${LINE} ${long} ${LINE}`} className="through" />}</svg>
        {late > 0 && <span style={{ top: late < 4 ? y + 18 : (y + LINE) / 2 }}>{late} min late</span>}</>}</div>
      <div className="line" ref={box} data-on={any}>
        {!phone && <svg className="arcs" width={wide} height="240" aria-hidden="true">{plan.gains.map(g => { const a = x(g.from), b = x(g.to), top = Math.max(0, 142 - 96 * (g.from - g.to))
          return <motion.path key={`${g.person}${g.to}`} d={`M${a} 142C${a} ${top} ${b} ${top} ${b} 140`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .5, ease, delay: wait(g.person) }} /> })}</svg>}
        <ol>{stops.map(s => { const p = who(s); return (
          <li key={s} style={phone ? { top: s * 82 } : { left: `${at[s]}%` }} className={s === plan.open ? 'free' : ''}><i /><b>{day(s)}</b>
            <span>{s === plan.open ? any ? 'Open for someone new' : 'Free at 09:00, nobody can come' : p && names.indexOf(p) + 1 !== s ? fits[p] : 'Booked'}</span></li>) })}</ol>
        <motion.span className="pill none" initial={false} animate={spot(plan.open)} transition={{ duration: any ? .5 + .13 * plan.earlier : .5, ease }}>Empty</motion.span>
        {names.map((n, i) => { const to = plan.slots[i], moved = i + 1 - to, w = wait(n); return (
          <motion.span key={n} className="pill" initial={false} animate={spot(to)} transition={{ duration: .5, ease, delay: w }}>
            <Hop to={to} delay={w} sideways={phone}>{n}{moved > 0 && <small>{moved * 7} days sooner</small>}</Hop></motion.span>) })}
      </div>
    </div>
  )
}
