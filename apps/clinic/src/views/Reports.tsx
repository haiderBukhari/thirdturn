import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { names, solve, type Mode, type Solution } from '@thirdturn/domain/kit.ts'
import { edges } from '@thirdturn/domain/schedule.ts'
import { inputs, type Room } from '@thirdturn/domain/room.ts'
import { Head, Icon, Section, day, ease, word } from '@thirdturn/ui/ui.tsx'
import evidence from '../../../../ThirdTurn-Engineering-Kit/evidence/results.json'
import './insights.css'

const rules: { mode: Mode; name: string; how: string }[] = [
  { mode: 'greedy', name: 'First come, first served', how: 'Give each free date to the first person in line who can use it.' },
  { mode: 'search', name: 'Look ahead', how: 'Compare every complete chain first. Most people moved wins, then most days.' },
  { mode: 'direct', name: 'One offer only', how: 'Give the date to the first person who can use it, then stop.' }
]
const people = (n: number) => `${word(n).toLowerCase()} ${n === 1 ? 'person' : 'people'}`

/** Why someone who could move did not. Read from the finished schedule, never written by hand. */
function left(res: Solution, allowed: number[][]) {
  return names.flatMap((n, i) => {
    if (!allowed[i].length || res.slots[i] <= i) return []
    const why = allowed[i].map(d => {
      const by = res.slots.findIndex((s, p) => s === d && p !== d - 1)
      return by >= 0 ? `${day(d)} went to ${names[by]}` : res.open === d ? `${day(d)} was free, but the rule had stopped` : `${day(d)} never came free`
    })
    return [`${n} stays on ${day(i + 1)}. ${allowed[i].length === 1 ? `Only ${day(allowed[i][0])} works for ${n}, and ${why[0].replace(day(allowed[i][0]), 'it')}` : why.join(', and ')}.`]
  })
}

function Schedule({ rule, res, step, allowed }: { rule: typeof rules[number]; res: Solution; step: number; allowed: number[][] }) {
  const at = Math.min(step, res.route.length), over = step >= res.route.length
  const from = (p: number) => p + 1, hops = res.route.slice(0, at)
  const where = names.map((n, i) => hops.some(h => h.person === n) ? res.slots[i] : from(i))
  const open = at ? names.indexOf(hops[at - 1].person) + 1 : 0, last = hops.at(-1)
  const days = where.reduce((sum, d, i) => sum + 7 * (from(i) - d), 0), stuck = left(res, allowed)
  const said = last ? `${day(where[names.indexOf(last.person)])} goes to ${last.person}. ${day(open)} is now free` : `${day(0)} is free`
  return <article className={`in-rule in-${rule.mode}`} aria-label={rule.name}>
    <h3>{rule.name}</h3><p>{rule.how}</p>
    <div className="in-sched" role="img" aria-label={`${rule.name}. ${names.map((n, i) => res.slots[i] < from(i) ? `${n} moves from ${day(from(i))} to ${day(res.slots[i])}` : `${n} stays on ${day(from(i))}`).join('. ')}. ${day(res.open)} is left open.`}>
      <div className="in-lane in-dates"><span /><div>{[0, 1, 2, 3, 4].map(d => <b key={d} className={d === open ? 'in-open' : ''}>{day(d)}</b>)}</div></div>
      {names.map((n, i) => {
        const moved = where[i] < from(i), behind = over && !moved && allowed[i].length > 0
        return <div className={`in-lane ${behind ? 'in-behind' : ''}`} key={n}><span>{n}</span><div>
          {[0, 1, 2, 3, 4].map(d => <i key={d} className={d === open ? 'in-open' : ''} />)}
          <motion.em className={moved ? 'in-moved' : behind ? 'in-left' : ''} initial={false} animate={{ x: `${where[i] * 100}%` }} transition={{ duration: .4, ease }}><span>{moved ? `${7 * (from(i) - where[i])} days` : behind ? 'Stuck' : over ? 'Stays' : 'Now'}</span></motion.em></div></div>
      })}
    </div>
    <p className="in-score"><strong>{hops.length} of 4</strong> people <strong>{days}</strong> days</p>
    <p className="in-why">{over ? stuck.length ? stuck.map(s => <span key={s}>{s}</span>) : res.earlier ? 'Everyone who could move did.' : 'Nobody has a date they could move to.' : `${said}.`}</p>
  </article>
}

const Bars = ({ rows, max }: { rows: [string, number][]; max: number }) => {
  const top = Math.max(...rows.map(r => r[1]))
  return <div className="hbars">{rows.map(([n, v]) => <div key={n}><span>{n}</span><div><motion.i className={v === top ? 'top' : ''} initial={false} animate={{ width: `${v / max * 100}%` }} transition={{ duration: .4, ease }} /></div><b>{v.toFixed(2)}</b></div>)}</div>
}

export function Reports({ room, now }: { room: Room; now: number }) {
  const live = edges(inputs(room, now)), calm = useReducedMotion()
  const cases = [
    { id: 'order', name: 'Bilal is first in line', edges: [[0], [0, 1], [2], [3]], rank: [1, 0, 2, 3], note: 'Suppose Bilal could also use January 7 and asked first. A first-come rule gives Bilal the only date Mina can use, so Mina is left behind.' },
    { id: 'room', name: 'Your board now', edges: live, rank: [0, 1, 2, 3], note: 'These are the facts on your board at this moment, with people asked in calendar order.' },
    { id: 'open', name: 'The shuttle comes at 08:50', edges: [[0], [1], [1, 2], [2, 3]], rank: [0, 1, 2, 3], note: 'This is the main story when everyone says yes. The line happens to be in a lucky order, so a first-come rule does just as well.' },
    { id: 'trade', name: 'More people or more days', edges: [[0], [1], [], [0]], rank: [3, 0, 1, 2], note: 'Noor could jump four weeks. Our rule prefers helping two people by one week each. That is a staff policy choice, not a medical fact.' }
  ]
  const [id, setId] = useState('order'), c = cases.find(x => x.id === id)!, key = JSON.stringify(c.edges)
  const results = rules.map(r => solve(c.edges, r.mode, c.rank)), [simple, best] = results
  const end = Math.max(...results.map(r => r.route.length)), days = Math.max(...results.map(r => r.waitDays))
  const [step, setStep] = useState(0), [play, setPlay] = useState(1), timer = useRef(0)
  useEffect(() => { // Plays the moves in order, so the first wrong turn is seen as it happens.
    if (calm) { setStep(end); return }
    setStep(0)
    let n = 0
    timer.current = window.setInterval(() => { n += 1; if (n > end) clearInterval(timer.current); else setStep(n) }, 800)
    return () => clearInterval(timer.current)
  }, [id, key, play, calm])
  const finding = !best.earlier ? 'Nobody can move on these facts, whichever rule you use'
    : best.waitDays < days ? 'Looking ahead helps more people, the simple rule gains more days'
    : simple.earlier === best.earlier && simple.waitDays === best.waitDays ? 'Here a simple rule does just as well'
    : `Looking ahead helps ${people(best.earlier)} instead of ${word(simple.earlier).toLowerCase()}`
  const mine = solve(live), first = solve(live, 'greedy')
  const total = (m: Mode) => evidence.summary[m].totalEarlier / evidence.instances, count = (n: number) => n.toLocaleString('en-US')
  return (
    <div className="work wide">
      <Head title={finding} sub={c.note} />
      <div className="in-pick"><div className="seg wrap" role="group" aria-label="Situation">{cases.map(x => <button key={x.id} id={`case-${x.id}`} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.name}</button>)}</div>
        {id !== 'room' && <p className="quiet">On your board right now, {!mine.earlier ? 'nobody can move yet, whichever rule is used.' : mine.earlier === first.earlier ? `both rules move ${people(mine.earlier)}.` : `looking ahead moves ${people(mine.earlier)} and a first-come rule moves ${people(first.earlier)}.`}</p>}</div>
      <Section title="Same free date, same people, three rules" note="Worked out on this page">
        <div className="in-play">
          <button id="play-moves" onClick={() => setPlay(p => p + 1)} disabled={!end}><Icon name="play" size={13} />Play the moves again</button>
          {end > 0 && <div className="in-steps" role="group" aria-label="Move">{Array.from({ length: end + 1 }, (_, i) => <button key={i} id={`move-${i}`} aria-pressed={i === step} aria-label={i ? `After move ${i}` : 'Start, before any move'} onClick={() => { clearInterval(timer.current); setStep(i) }}>{i || 'Start'}</button>)}</div>}
        </div>
        <div className="in-rules">{rules.map((r, i) => <Schedule key={r.mode} rule={r} res={results[i]} step={step} allowed={c.edges} />)}</div>
        <details><summary>Which dates each person could use</summary><ul className="plain">{names.map((n, i) => <li key={n}>{n}, booked {day(i + 1)}: {c.edges[i].length ? c.edges[i].map(day).join(' or ') : 'no earlier date'}</li>)}<li>Order of the line for the two simple rules: {c.rank.map(i => names[i]).join(', ')}</li></ul></details>
      </Section>
      <Section title="Does this hold beyond one example?" note="A recorded software test, separate from the counts above">
        <div className="in-proof"><div><p className="in-lead">We tried every pattern of allowed dates, in every order of the line: {count(evidence.instances)} artificial cases.</p>
          <Bars max={4} rows={rules.map(r => [r.name, total(r.mode)])} /><p className="quiet">Average people moved, out of 4.</p></div>
          <div><p>In {count(evidence.summary.greedy.lowerCount)} cases, first come, first served helped fewer people. In {count(evidence.summary.greedy.higherDays)} it gained more total days, because looking ahead counts people first.</p>
            <p className="in-limit"><b>What this does not say.</b> These are software tests, not clinical results. They say nothing about how often a real clinic would benefit, about attendance or about health outcomes.</p></div></div>
        <details><summary>Where these numbers come from</summary><p>{count(evidence.graphs)} patterns of allowed dates, each in {evidence.ordersPerGraph} orders. Recorded in evidence/results.json and reproduced with engine/check.mjs.</p></details>
      </Section>
    </div>
  )
}
