import { MotionConfig, animate, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { days, names, type Person } from '@thirdturn/domain/kit.ts'
import { CLOCK_START, CUTOFF, FACTS, USUAL_ARRIVAL, hhmm, rideRequest } from '@thirdturn/domain/fixture.ts'
import { plan as planOf, planFrom, smallestChange } from '@thirdturn/domain/schedule.ts'
import { Icon, Mark, day, list, word } from '@thirdturn/ui/ui.tsx'
import { LIVE, type Live } from '../desk.ts'
import { Board, Totals } from '../views/Board.tsx'
import { AgentMap } from './AgentMap.tsx'
import { Network, useSize, useSmall } from './Network.tsx'
import { Countdown, PlayButton, useAuto } from './auto.tsx'
import './home.css'

const at = (arrive: number, declines: Person[] = []) => planOf({ arrive, fresh: true, declines, facts: FACTS })
const people = (n: number) => `${word(n)} ${n === 1 ? 'person' : 'people'}`
/** The least the clinic could ask for. Worked out here, by the same function the dashboard uses. */
const least = smallestChange({ arrive: USUAL_ARRIVAL, fresh: true, declines: [], facts: FACTS })!
const jump = (id: string) => (e: MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }

const REPO = 'https://github.com/haiderBukhari/thirdturn', openSlots = LIVE ? '/open-slots' : `${REPO}/tree/main/ThirdTurn-Open-Slots`
export function Home({ launch, live }: { launch: () => void; live: Live | null }) {
  const [arrive, setArrive] = useState(USUAL_ARRIVAL), still = useReducedMotion(), moving = useRef<{ stop: () => void } | null>(null)
  const plan = useMemo(() => at(arrive), [arrive]), late = arrive - CUTOFF
  const hero = useRef<HTMLElement>(null), auto = useAuto(hero, () => slide(arrive > CUTOFF ? least.arrive : USUAL_ARRIVAL), 5200, 2600)
  const set = (m: number) => { auto.stop(); moving.current?.stop(); setArrive(m) }
  const slide = (to: number) => { moving.current?.stop(); if (still) setArrive(to); else moving.current = animate(arrive, to, { duration: .8, ease: [.4, 0, .3, 1], onUpdate: v => setArrive(Math.round(v)) }) }
  useEffect(() => () => moving.current?.stop(), [])
  const result = plan.earlier ? `At ${hhmm(arrive)}, ${people(plan.earlier).toLowerCase()} can come sooner. ${plan.waitDays} days of waiting, gone.` : `At ${hhmm(arrive)} the shuttle is ${late} ${late === 1 ? 'minute' : 'minutes'} late for check-in. Nobody can move.`
  const [heard, setHeard] = useState('')
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (auto.playing) return; const id = setTimeout(() => setHeard(result), 500); return () => clearTimeout(id) }, [result])
  const go = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); launch() }
  // A plain function, not a component: the link must survive every redraw while the shuttle moves, or clicks get lost.
  const launchLink = (id: string, children: ReactNode = 'Launch Interactive Demo') => <a id={id} className="launch" href={LIVE ? '/app' : '#/openings'} onClick={go}>{children}</a>
  return <MotionConfig reducedMotion="user"><div className="home">
    <div className="hero">
      <header>
        <a className="name" href="#top" onClick={jump('top')}><Mark />ThirdTurn</a>
        <nav aria-label="Main"><a href="#waiting" onClick={jump('waiting')}>The problem</a><a href="#permission" onClick={jump('permission')}>Permission</a><a href="#agents" onClick={jump('agents')}>Agents</a><a href="#proof" onClick={jump('proof')}>Proof</a>
          {LIVE && <button id="ask" type="button" aria-expanded="false" aria-controls="assistant" onClick={() => dispatchEvent(new Event('thirdturn:ask'))}>Ask<span className="can-call-only"> or call</span> the agent</button>}</nav>
        {launchLink('launch-top', 'Launch demo')}
      </header>
      <main id="top" ref={hero}>
        <div className="lead">
          <h1>What could ten minutes change?</h1>
          <div><p>One cancellation. Four patients. Twenty-eight days of waiting eliminated.</p><p className="how">ThirdTurn connects independent clinic, ride, imaging and interpretation websites to find earlier dates everyone can actually attend.</p><span className="start">{launchLink('launch')}<a id="explore-agents" className="second" href="#agents" onClick={jump('agents')}>Explore the agents</a></span></div>
        </div>
        <Network arrive={arrive} plan={plan} set={set} />
        <div className="outcome">
          <p>{result}</p><dl className="gauge">{([['Shuttle arrives', hhmm(arrive), late > 0], ['Check-in closes', '08:50', false], ['January 7', plan.earlier ? 'Feasible' : 'Blocked', !plan.earlier], ['People helped', `${plan.earlier} of 4`, false], ['Days gained', String(plan.waitDays), false]] as [string, string, boolean][]).map(([k, v, bad]) => <div key={k} className={bad ? 'bad' : ''}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="sr" role="status">{heard}</p>
          <div className="swap" role="group" aria-label="When the shuttle arrives">{([['usual', USUAL_ARRIVAL, 'As it is today'], ['ten', least.arrive, 'Ten minutes earlier']] as const).map(([id, m, note]) => <button key={id} id={id} type="button" aria-pressed={arrive === m} onClick={() => { auto.stop(); slide(m) }}><b>{hhmm(m)}</b>{note}{arrive === m && <Countdown auto={auto} />}</button>)}
            <PlayButton id="hero-play" auto={auto} what="the shuttle demonstration" /></div>
          <small>Illustrative scenario with made-up people. The dates are calculated on this page by ThirdTurn’s own scheduling code.</small>
        </div>
      </main>
    </div>
    <Waiting />
    <Refusal />
    <Permission />
    <AgentMap live={live} />
    <Proof />
    <section className="scope" id="scope"><h2>Working today, with people in charge</h2>
      <div><h3>Built and tested</h3><ul>
        <li><b>Four websites, four networks, five agents.</b> The clinic, a ride desk, imaging and interpretation each keep their own record and publish their own network.{!LIVE && ' This copy is one page, so it plays the partners itself.'}</li>
        <li><b>The open web standard for agents.</b> Every site runs the official Agentic Web runtime, unchanged.</li>
        <li><b>Reserved, not just offered.</b> Partners reserve before the clinic books. If one cancels later, staff and the patient are told, and no date moves by itself.</li>
        <li><b>One change, one receipt.</b> Confirming twice writes once. If a reply is lost, staff look up the receipt and never send it again.</li></ul></div>
      <div><h3>People decide</h3><ul>
        <li><b>A no is always safe.</b> The booked date stays, nobody asks why, and the plan is worked out again.</li>
        <li><b>Staff make the medical calls.</b> They decide who is cleared. ThirdTurn never ranks anyone by need.</li>
        <li><b>Every number is worked out live.</b> 28 days is the answer for this demo month. Change the facts and it changes too.</li>
        <li><b>Safe to try.</b> This is a demo, so every person, clinic, date and fare is invented. Press anything you like.</li></ul></div>
    </section>
    <section className="close"><h2>Now run the clinic desk</h2>
      <p>Find the smallest change, ask the dispatcher, answer as a patient, then confirm. You play every part.</p>{launchLink('launch-end')}
      <footer><span><Mark />ThirdTurn</span><nav aria-label="Project">{([['GitHub', REPO], ['Open Slots', openSlots], ['Documentation', `${REPO}#readme`], ['Public manifest', LIVE ? '/agent-manifest.json' : `${REPO}/tree/main/sites`], ['Test results', `${REPO}/tree/main/reports/production`]] as const).map(([t, to]) => <a key={t} href={to} {...(to.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>{t}</a>)}</nav><p>Scheduling support, not medical advice. All data is synthetic.</p></footer></section>
  </div></MotionConfig>
}

/** One mark is one day. The clock starts on the demo's Monday, January 4. */
const today = new Date(CLOCK_START).toISOString().slice(0, 10), daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000)
function Waiting() {
  const ref = useRef<HTMLDivElement>(null), seen = useInView(ref, { once: true, amount: .5 }), after = least.plan
  const span = daysTo(days[4]), rows = names.map((n, i) => ({ n, now: daysTo(days[i + 1]), then: daysTo(days[after.slots[i]]) }))
  const total = rows.reduce((a, r) => a + r.now, 0), saved = rows.reduce((a, r) => a + r.now - r.then, 0)
  return <section className="waiting" id="waiting">
    <div><h2>The scanner was free. The shuttle was ten minutes late.</h2>
      <p>A patient cancelled January 7. The scan at 09:00 was open. So was the specialist at 11:00, and there was a ride home at 12:30. Staff had already cleared Mina to come.</p>
      <p>Mina’s shuttle reaches the clinic at 09:00. Check-in closes at 08:50. So the room stays empty, and four people keep waiting for dates that could have been closer.</p></div>
    <aside className="study"><p><b>Eight of ten.</b> In a 2026 study of ten US health systems chosen for how well their automated waitlists fill, eight left out patients with linked appointments, such as a scan and a doctor’s visit.</p>
      <p>Ten chosen systems do not describe every clinic. <a id="study" href="https://doi.org/10.2196/90091" target="_blank" rel="noopener">Read the study, Table 3</a></p></aside>
    <figure ref={ref} data-seen={seen}>
      <div className="tally" role="img" aria-label={rows.map(r => `${r.n} waits ${r.now} days, and could wait ${r.then}`).join('. ')}>
        {rows.map((r, k) => <div key={r.n}><b>{r.n}</b><span>{Array.from({ length: span }, (_, i) => <i key={i} className={i < r.then ? 'day' : i < r.now ? 'day extra' : ''} style={{ transitionDelay: `${k * 140 + (i - r.then) * 45}ms` }} />)}</span><em>{r.now} days<small>could be {r.then}</small></em></div>)}
        <div className="scale" aria-hidden="true"><b /><span>{days.map((d, i) => <u key={d} style={{ left: `${daysTo(d) / span * 100}%` }}>{day(i)}</u>)}</span><em /></div>
      </div>
      <figcaption>Each mark is one day of waiting, counted from Monday, January 4. Together that is {total} days. The {saved} orange ones are the days ten minutes would have saved.</figcaption>
    </figure>
  </section>
}

function Refusal() {
  const [no, setNo] = useState<Person | null>('Bilal'), plan = at(CUTOFF, no ? [no] : [])
  const box = useRef<HTMLDivElement>(null), turn = [null, ...names], auto = useAuto(box, () => setNo(n => turn[(turn.indexOf(n) + 1) % turn.length]), 4200), say = !auto.playing, all = at(CUTOFF)
  const said = !no ? `Everyone says yes. ${people(all.earlier)} come sooner and gain ${all.waitDays} days.`
    : !plan.earlier ? `${no} says no. Only ${no} was cleared for January 7, so the date goes back to staff.`
    : `${no} says no and keeps ${day(names.indexOf(no) + 1)}. ${list(plan.gains.map(g => g.person))} still gain ${plan.waitDays} days${plan.waitDays === all.waitDays ? ', the same total' : ''}.`
  return <section className="refusal" id="refusal">
    <div className="intro"><h2>Anyone can say no</h2><p>Each person is asked on their own page and sees only their own dates. A no is final, nobody asks why, and the plan is worked out again without them.</p></div>
    <div className="frame" ref={box}>
      <div className="choose" role="group" aria-label="Who says no"><span>Who says no?</span>{[null, ...names].map(n => <button key={n ?? 'none'} id={`no-${n ?? 'one'}`} type="button" aria-pressed={n === no} onClick={() => { auto.stop(); setNo(n) }}>{n ?? 'Nobody'}{n === no && <Countdown auto={auto} />}</button>)}<PlayButton id="refusal-play" auto={auto} what="the refusal examples" /></div>
      <Board plan={plan} done={false} hypothetical={false} declined={no ? [no] : []} interrupted={null} rideNote={null} alone />
      <div className="under"><Totals plan={plan} done={false} /><p role={say ? 'status' : undefined}>{said}</p></div>
    </div>
    <small>This is the dashboard’s own schedule, running on this page with an 08:50 arrival.</small>
  </section>
}

const desks = [
  { id: 'ride', name: 'Mobility desk', agent: 'ride_agent', ask: 'Can the shuttle arrive earlier?', sent: [['Trip', 'Zone A to Stop C'], ['Day', 'January 7'], ['Arrive by', rideRequest.arriveBy], ['Return from', rideRequest.returnFrom], ['Vehicle', 'Accessible'], ['Highest fare', 'CAD 0']], reply: 'Yes, 08:50. The offer stays open for ten minutes.' },
  { id: 'scan', name: 'Imaging', agent: 'scan_agent', ask: 'Is the scan window open?', sent: [['Reference', rideRequest.scenario]], reply: 'January 7 at 09:00 is available for 20 minutes.' },
  { id: 'words', name: 'Interpretation', agent: 'language_agent', ask: 'Is an interpreter available?', sent: [['Reference', rideRequest.scenario]], reply: 'Yes, on January 14 and 21, from 08:45 to 12:15.' }
]
function Permission() {
  const [k, setK] = useState(0), [answer, setAnswer] = useState<'yes' | 'no' | null>(null), d = desks[k]
  const wire = useRef<HTMLDivElement>(null), auto = useAuto(wire, () => { if (answer) { setAnswer(null); setK((k + 1) % desks.length) } else setAnswer(k === 2 ? 'no' : 'yes') }, answer ? 4600 : 3200)
  const road = useRef<HTMLDivElement>(null), [w, h] = useSize(road, [600, 250]), phone = useSmall()
  /** From the clinic, through one gate, to the partner that was picked. */
  const way = (i: number) => { if (phone) return `M20 0V${h}`; const y = h * [.15, .5, .85][i], g = w * .3; return `M0 ${h / 2}H${g}C${g + (w - g) * .5} ${h / 2} ${g + (w - g) * .4} ${y} ${w} ${y}` }
  return <section className="permission" id="permission">
    <div className="intro"><h2>Nothing leaves without a yes</h2><p>The clinic’s agent cannot look into a partner’s system. It asks that partner’s own agent one question, and only after staff have seen exactly what would be sent.</p></div>
    <div className="wire" ref={wire} data-answer={answer ?? 'none'}>
      <div className="node"><Mark /><b>Clinic desk</b><span>clinic_desk</span></div>
      <div className="road" ref={road} aria-hidden="true"><svg width={w} height={h}>{desks.map((x, i) => i !== k && <path key={x.id} d={way(i)} />)}<path d={way(k)} className="now" /></svg><i />
        <motion.em key={`${k}${answer}`} style={{ offsetPath: `path("${way(k)}")` }} initial={{ offsetDistance: '0%' }} animate={{ offsetDistance: answer === 'yes' ? ['0%', '100%', '100%', '0%'] : '0%' }} transition={{ duration: 2, times: answer === 'yes' ? [0, .4, .55, 1] : undefined, ease: 'easeInOut' }} /></div>
      <div className="desks3" role="group" aria-label="Partner">{desks.map((x, i) => <button key={x.id} id={`desk-${x.id}`} type="button" className="node" aria-pressed={i === k} onClick={() => { auto.stop(); setK(i); setAnswer(null) }}><b>{x.name}</b><span>{x.agent}</span></button>)}</div>
    </div>
    <div className="letter">
      <div><h3>{d.ask}</h3><dl>{d.sent.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>
      <div className="kept"><h3>Stays in the clinic</h3><p>Names. Medical details. Other bookings. What anyone answered.</p></div>
      <div className="choice">{answer ? <p role={auto.playing ? undefined : 'status'}><b>{answer === 'yes' ? d.name : 'Nothing was sent'}</b>{answer === 'yes' ? d.reply : `${d.name} never learns there was a question.`}</p> : <p>Contact the {d.name === 'Imaging' ? 'imaging desk' : d.name === 'Interpretation' ? 'interpretation desk' : 'mobility desk'}?</p>}
        <span><PlayButton id="permission-play" auto={auto} what="the permission example" />{answer ? <button id="ask-again" type="button" onClick={() => { auto.stop(); setAnswer(null) }}>Ask again</button> : <><button id="say-no" type="button" onClick={() => { auto.stop(); setAnswer('no') }}>Don’t contact</button><button id="say-yes" type="button" className="yes" onClick={() => { auto.stop(); setAnswer('yes') }}>Allow contact</button></>}</span></div>
    </div>
    <small>An example with a prepared reply. This section contacts nobody.</small>
  </section>
}

/** All 1,024 ways four people could be cleared for earlier dates: one yes or no for each of ten person and date pairs. */
const pairs = names.flatMap((_, p) => Array.from({ length: p + 1 }, (_, d) => [p, d] as const))
const pattern = (n: number) => names.map((_, p) => pairs.flatMap(([q, d], bit) => q === p && n >> bit & 1 ? [d] : []))
interface Run { ms: number; plans: { earlier: number; waitDays: number }[] }
function Proof() {
  const ref = useRef<HTMLCanvasElement>(null), seen = useInView(ref, { once: true, amount: .3 }), [run, setRun] = useState<Run | null>(null), [over, setOver] = useState<number | null>(null), [shade, setShade] = useState(0)
  const go = () => { const t = performance.now(), plans = Array.from({ length: 1024 }, (_, n) => { const p = planFrom(pattern(n)); return { earlier: p.earlier, waitDays: p.waitDays } }); setRun({ ms: performance.now() - t, plans }) } // planFrom throws if the two solvers ever differ.
  useEffect(() => { if (seen && !run) { const id = setTimeout(go, 60); return () => clearTimeout(id) } }, [seen])
  useEffect(() => { const f = () => setShade(n => n + 1), o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look'] }); addEventListener('resize', f); return () => { o.disconnect(); removeEventListener('resize', f) } }, [])
  const cols = () => (ref.current?.clientWidth ?? 640) < 520 ? 32 : 64
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, n = cols(), lines = 1024 / n, w = c.clientWidth, cell = w / n, tall = cell * (n === 64 ? 1.35 : 1.6), k = devicePixelRatio || 1, css = getComputedStyle(c)
    c.style.height = `${tall * lines}px`; c.width = w * k; c.height = tall * lines * k; g.scale(k, k)
    for (let i = 0; i < 1024; i++) {
      const p = run?.plans[i].earlier ?? 0, h = tall * (.12 + p * .175), x = (i % n + .5) * cell, y = (Math.floor(i / n) + .9) * tall
      g.fillStyle = i === over ? css.getPropertyValue('--spark') : p ? css.getPropertyValue('--accent') : css.getPropertyValue('--line2'); g.globalAlpha = i === over || !p ? 1 : .34 + p * .165
      g.fillRect(x - Math.max(1, cell * .16), y - h, Math.max(2, cell * .32), h)
    }
  }, [run, over, shade])
  const point = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(), n = cols(); setOver(Math.min(1023, Math.max(0, Math.floor((e.clientY - r.top) / r.height * (1024 / n)) * n + Math.floor((e.clientX - r.left) / r.width * n)))) }
  const count = (n: number) => run?.plans.filter(p => p.earlier === n).length ?? 0
  const about = over === null ? null : pattern(over)
  return <section className="proof" id="proof">
    <div className="intro"><h2>Two solvers have to agree</h2><p>Every plan is worked out twice, by two programs written in different ways. If they ever disagree, ThirdTurn shows nothing. Here your browser checks them against each other in every possible case.</p></div>
    <div className="field">
      <canvas ref={ref} role="img" aria-label={`1,024 marks, one for each pattern of allowed dates. Taller marks help more people. ${[0, 1, 2, 3, 4].map(n => `${count(n)} patterns help ${n}`).join(', ')}.`} onPointerMove={point} onPointerLeave={() => setOver(null)} />
      <div className="read">
        <p className="score"><b>{run ? '1,024 of 1,024' : 'Checking…'}</b><span>{run ? `patterns agree, in ${run.ms < 1 ? 'under 1' : Math.round(run.ms)} ms on this device` : ' '}</span></p>
        <button id="run-proof" type="button" onClick={go}><Icon name="reset" />Run it again</button>
        <p className="which">{about && run ? <><b>{people(run.plans[over!].earlier)} {run.plans[over!].earlier === 1 ? 'moves' : 'move'}, {run.plans[over!].waitDays} days gained</b>{about.map((a, i) => a.length ? `${names[i]}: ${a.map(day).join(' or ')}` : null).filter(Boolean).join('. ') || 'Nobody is cleared for an earlier date'}.</>
          : <><b>One mark, one pattern of allowed dates</b>The taller the mark, the more people can come sooner. Point at one to read it.</>}</p>
      </div>
    </div>
    <small>These are software tests on invented cases. They say nothing about how often a real clinic would benefit.</small>
  </section>
}
