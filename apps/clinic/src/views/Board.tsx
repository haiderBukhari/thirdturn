import { motion } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { days, names, type Person } from '@thirdturn/domain/kit.ts'
import { CUTOFF, hhmm } from '@thirdturn/domain/fixture.ts'
import type { Plan } from '@thirdturn/domain/schedule.ts'
import { day, ease } from '@thirdturn/ui/ui.tsx'

/** What the viewer last saw, so a change made on another screen still plays on return. */
let lastSeen = { slots: [1, 2, 3, 4], open: 0 }
const at = (slot: number) => `${slot * 100}%`

/** `alone` is for the homepage, which has its own story and must not affect what the desk remembers. */
export function Board({ plan, done, hypothetical, declined, interrupted, rideNote, alone }: { alone?: boolean; plan: Plan; done: boolean; hypothetical: boolean; declined: Person[]; interrupted: Person | null; rideNote: string | null }) {
  const from = useRef(alone ? { slots: plan.slots, open: plan.open } : lastSeen).current
  useEffect(() => { if (!alone) lastSeen = { slots: plan.slots, open: plan.open } }, [plan])
  const order = (p: Person) => Math.max(0, plan.route.findIndex(h => h.person === p))
  const verb = done ? 'Booked' : hypothetical ? 'What if' : 'Proposed'
  return (
    <div className="board" role="table" aria-label="Schedule, booked and proposed dates">
      <div className="lane heads" role="row"><span role="columnheader">Thursdays</span>
        <div className="cols">{days.map((d, i) => <b key={d} role="columnheader" className={i === plan.open ? 'is-open' : ''}>{day(i)}</b>)}</div></div>
      <div className="lane openlane" role="row"><span role="rowheader">Open slot</span>
        <div className="cols" role="cell" aria-label={`Open date ${day(plan.open)}`}>
          {days.map(d => <i key={d} />)}
          {plan.open > 0 && <div className="slot past" style={{ left: 0 }}><span>Was<em className="long">here</em></span></div>}
          <motion.div className="slot" initial={{ x: at(from.open) }} animate={{ x: at(plan.open) }} transition={{ duration: plan.open ? .42 + .11 * plan.earlier : .42, ease }}><span className="hatch">Open</span></motion.div>
        </div></div>
      {names.map((n, i) => {
        const home = i + 1, to = plan.slots[i], moved = to < home, wait = order(n) * .11
        const text = moved ? null : interrupted === n ? ['With staff', 'Staff'] : declined.includes(n) ? ['Keeps date', 'Kept'] : ['Booked', 'Booked']
        return (
          <div className="lane" role="row" key={n}><span role="rowheader">{n}</span>
            <div className="cols" role="cell" aria-label={moved ? `${n}, booked ${day(home)}, ${verb.toLowerCase()} ${day(to)}, ${7 * (home - to)} days earlier` : `${n}, booked ${day(home)}, no change`}>
              {days.map(d => <i key={d} />)}
              {n === 'Mina' && rideNote && !moved && <div className="slot" style={{ left: 0 }}><span className="blocked"><em className="long">{rideNote}</em><em className="short">Late</em></span></div>}
              {moved && <motion.div className="slot past" style={{ left: at(home / 5) }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: wait + .2, duration: .2 }}><span>{done ? 'Before' : <><em className="long">Booked now</em><em className="short">Now</em></>}</span></motion.div>}
              {moved && home - to > 1 && <motion.div className="trail" style={{ left: `${(to + 1) * 20}%`, width: `${(home - to - 1) * 20}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: wait + .3 }} />}
              <motion.div className="slot mover" initial={{ x: at(from.slots[i]) }} animate={{ x: at(to) }} transition={{ duration: .42, ease, delay: moved ? wait : 0 }}>
                <span className={moved ? 'moved' : interrupted === n ? 'held' : 'booked'}>{moved ? <><em className="long">{verb}</em><small>{7 * (home - to)} days</small></> : <><em className="long">{text![0]}</em><em className="short">{text![1]}</em></>}</span></motion.div>
            </div></div>
        )
      })}
    </div>
  )
}
export const Totals = ({ plan, done }: { plan: Plan; done: boolean }) => (
  <dl className="totals"><div><dd>{plan.earlier} of 4</dd><dt>people earlier</dt></div><div><dd>{plan.waitDays}</dd><dt>days gained</dt></div><div><dd>{day(plan.open)}</dd><dt>{done ? 'now open' : 'open date'}</dt></div></dl>
)

export function Arrivals({ arrive, fresh, source, rows, shown }: { arrive: number; fresh: boolean; source: 'usual' | 'offer' | 'whatif'; rows: { arrive: number; people: number }[]; shown: boolean }) {
  const late = arrive - CUTOFF, any = rows.some(r => r.people), pos = (m: number) => `${(m - 510 + .5) / 31 * 100}%`
  const by = new Map(rows.map(r => [r.arrive, r.people]))
  const name = source === 'usual' ? 'The usual shuttle' : source === 'offer' ? 'The offered ride' : 'The what-if ride'
  return (
    <div className="arrivals">
      <div className="plot" aria-hidden="true">
        <div className="bars31">{Array.from({ length: 31 }, (_, i) => {
          const m = 510 + i, n = shown ? by.get(m) ?? 0 : 0
          return <motion.i key={m} className={`${n ? 'can' : ''} ${m === arrive ? (late > 0 || !fresh ? 'here late' : 'here') : ''}`} initial={false} animate={{ height: n ? 8 + n * 11 : 6 }} transition={{ duration: .3, ease, delay: shown ? (540 - m) * .018 : 0 }} />
        })}</div>
        <div className="cutoff" style={{ left: pos(CUTOFF) } as CSSProperties} />
        {late > 0 && <motion.div className="gap" initial={false} animate={{ width: `${late / 31 * 100}%` }} transition={{ duration: .42, ease }} style={{ left: pos(CUTOFF) }}>{late > 5 && <span>{late} min</span>}</motion.div>}
        <motion.div className={late > 0 || !fresh ? 'ride late' : 'ride'} initial={false} animate={{ left: pos(arrive) }} transition={{ duration: .42, ease }}><b className={arrive > 533 ? 'end' : arrive < 517 ? 'start' : ''}>{hhmm(arrive)}</b></motion.div>
      </div>
      <div className="axis" aria-hidden="true">{[510, 520, 530, 540].map(m => <span key={m} className={m === CUTOFF ? 'cut' : ''} style={{ left: pos(m) }}>{hhmm(m)}{m === CUTOFF && <em> check-in closes</em>}</span>)}</div>
      <p>{name} arrives at {hhmm(arrive)}. {!fresh ? 'That offer has expired.' : late > 0 ? `Check-in closes at 08:50, so it is ${late} ${late === 1 ? 'minute' : 'minutes'} late.` : 'That is in time for check-in.'}{' '}
        {shown && (any ? `At 08:51 nobody could move. At 08:50, ${by.get(530)} could.` : 'None of the 31 arrival times helps, so the ride is not the only thing in the way.')}</p>
    </div>
  )
}
