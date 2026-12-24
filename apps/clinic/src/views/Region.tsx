import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { LARGE, OFFSETS, REGIONAL, because, clinicName, counts, dayName, eventLog, fingerprint, list, makeWorld, offline, provider, shortDay, slotName, solveRegion, validateRegion, type Outage, type Policy, type Size, type World } from '@thirdturn/domain/region.ts'
import { Chip, Facts, Head, Icon, Panel, Section, Tick, ease, type Tone } from '@thirdturn/ui/ui.tsx'
import './region.css'

type Stage = 0 | 1 | 2
type State = 'plain' | 'lost' | 'new' | 'early'
const OPENING = 82, RUNS = 40
const policies: [Policy, string][] = [['ahead', 'Look ahead'], ['first', 'First match']]
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
const ms = (n: number) => n < .01 ? 'under 0.01 ms' : `${n < 10 ? n.toFixed(2) : n.toFixed(0)} ms`
const span = (o: Outage) => o.days === 1 ? shortDay(o.from) : `${shortDay(o.from)} to ${12 + OFFSETS[o.from + o.days - 1]}`
const mark: Record<State, [string, Tone]> = { plain: ['No change', ''], lost: ['No date yet', 'warn'], new: ['New date', 'ok'], early: ['Came earlier', 'accent'] }

export function Region() {
  const [seed, setSeed] = useState(OPENING), [clinic, setClinic] = useState(0), [from, setFrom] = useState(3), [length, setLength] = useState(3)
  const [stage, setStage] = useState<Stage>(0), [policy, setPolicy] = useState<Policy>('ahead'), [picked, setPicked] = useState<number | null>(null)
  const [run, setRun] = useState(0), [times, setTimes] = useState<Record<Policy, number> | null>(null), [replayed, setReplayed] = useState('')
  const outage = useMemo<Outage>(() => ({ clinic, from, days: Math.min(length, 9 - from) }), [clinic, from, length])
  const world = useMemo(() => makeWorld(seed), [seed])
  const results = useMemo(() => ({ first: solveRegion(world, outage, 'first'), ahead: solveRegion(world, outage, 'ahead') }), [world, outage])
  const panel = useRef<HTMLDivElement>(null), timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => stop, [])

  const r = results[policy], upTo = stage === 2 ? 3 : 1, now = counts(world, r, upTo), lost = r.interrupted
  const at = stage === 0 ? world.people.map((p, i) => p.cancelled || lost.includes(i) ? null : p.booked) : stage === 1 ? r.rehomed : r.final
  const state = (i: number): State => lost.includes(i) ? at[i] === null ? 'lost' : 'new' : at[i] !== null && at[i] !== world.people[i].booked ? 'early' : 'plain'
  const without = lost.filter(i => at[i] === null), found = lost.filter(i => at[i] !== null), early = r.moves.filter(m => m.step === 2).map(m => m.person)
  const name = clinicName(clinic), id = (i: number) => world.people[i].id

  /** Anything that changes the question starts again from the outage. */
  const fresh = (f: () => void) => { stop(); f(); setStage(0); setPicked(null); setTimes(null); setReplayed(''); setRun(n => n + 1) }
  const measure = () => {
    const one = (p: Policy) => { const t = performance.now(); for (let k = 0; k < RUNS; k++) solveRegion(world, outage, p); return (performance.now() - t) / RUNS }
    setTimes({ first: one('first'), ahead: one('ahead') })
  }
  const next = () => {
    stop(); setPicked(null)
    if (stage === 0) { measure(); setStage(1) } else if (stage === 1) setStage(2); else fresh(() => setSeed(s => s + 1))
  }
  const replay = () => {
    stop()
    // A real second calculation from the example number, compared with the one on screen.
    const again = policies.every(([p]) => fingerprint(solveRegion(makeWorld(seed), outage, p)) === fingerprint(results[p]))
    setStage(0); setPicked(null); setRun(n => n + 1); setReplayed(again ? 'Replayed. Same people, same answers, same result.' : 'The replay gave a different result. That is a fault in this page.')
    timers.current = [setTimeout(() => { measure(); setStage(1) }, 900), setTimeout(() => setStage(2), 2400)]
  }
  const pick = (i: number) => {
    setPicked(i)
    if (matchMedia('(max-width: 1120px)').matches) panel.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }

  const title = stage === 0 ? `The ${name} scanner is offline ${outage.days === 1 ? 'on' : 'from'} ${span(outage)}`
    : !lost.length ? 'Nobody lost a scan this time' : without.length ? `${now.rehomed} of ${people(lost.length)} ${lost.length === 1 ? 'has' : 'have'} a new date` : lost.length === 1 ? 'The one person hit has a new date' : `All ${people(lost.length)} have a new date`
  const sub = stage === 0 ? `${lost.length ? `${people(lost.length)} ${lost.length === 1 ? 'loses' : 'lose'} their scan` : 'Nobody was booked on it'}. Everyone else keeps their booking unless they asked for an earlier date.`
    : `${without.length ? `${people(without.length)} still ${without.length === 1 ? 'needs' : 'need'} staff.` : lost.length ? 'Nobody is left for staff.' : ''}${stage === 2 ? ` ${now.optional ? `${people(now.optional)} who asked for earlier dates ${now.optional === 1 ? 'comes' : 'come'} in sooner.` : 'No earlier date fitted anyone who asked.'}` : ' No other booking has moved.'}`
  const [step, tell, label] = stage === 0 ? ['Step 1 of 2', 'People who lost their scan come first.', lost.length ? `Find new dates for ${people(lost.length)}` : 'Check for people without a scan']
    : stage === 1 ? ['Step 2 of 2', 'Others asked for earlier dates. Offer what is free.', 'Offer the free dates'] : ['Done', replayed || 'Compare both methods, or select anyone to see why.', 'Try another example']
  const ways = <span className="rg-ways">Method<span className="seg" role="group" aria-label="Method shown in the calendar">{policies.map(([p, n]) => <button key={p} id={`rg-policy-${p}`} aria-pressed={policy === p} onClick={() => { stop(); setPolicy(p) }}>{n}</button>)}</span></span>
  const row = (i: number, why: boolean): ReactNode => <li key={id(i)}><button id={`rg-list-${id(i)}`} aria-pressed={picked === i} onClick={() => pick(i)}><b>{id(i)}</b><span>{why ? because(world, outage, r, i, upTo) : at[i] === null ? `Had ${slotName(world, world.people[i].booked)}` : <>{slotName(world, at[i]!)}<small>was {slotName(world, world.people[i].booked)}</small></>}</span></button></li>

  return (
    <div className="split rg">
      <div className="work">
        <Head title={title} sub={sub} />
        <p className="sr" role="status">{title}. {sub} {replayed}</p>
        <Section title="Scan calendar" note={ways}>
          <div className="rg-next"><p><b>{step}.</b> {tell}</p><button id="rg-replay" disabled={!stage} onClick={replay}><Icon name="reset" />Replay</button><button id="rg-next" className="primary" onClick={next}>{label}</button></div>
          <dl className="totals rg-totals">{([['Lost their scan', now.interrupted, 'lost'], ['Have a new date', stage ? now.rehomed : 0, 'new'], [stage ? 'Need staff' : 'Without a date', without.length, 'staff'], ['Came earlier', stage === 2 ? now.optional : 0, 'early']] as const).map(([k, v, key]) =>
            <div key={key} className={key === 'staff' && v ? 'bad' : ''}><dt>{k}</dt><dd id={`rg-count-${key}`}>{v}</dd></div>)}</dl>
          <Calendar key={`${seed}-${run}`} world={world} outage={outage} at={at} state={state} picked={picked} pick={pick} />
          <ul className="rg-legend" aria-label="Key"><li><i className="rg-chip lost"><Icon name="x" size={12} /></i>Lost their scan</li><li><i className="rg-chip new"><Icon name="check" size={12} /></i>New date</li><li><i className="rg-chip early"><Icon name="back" size={12} /></i>Came earlier</li><li><i className="rg-key off" />Offline</li><li><i className="rg-key" />Free</li><li>Blank means no session</li><li>All people are synthetic, January 2027</li></ul>
        </Section>
        <Section title="Change the outage" note="The drill starts again">
          <div className="rg-form">
            <label>Scanner<select id="rg-scanner" value={clinic} onChange={e => fresh(() => setClinic(+e.target.value))}>{[0, 1, 2].map(c => <option key={c} value={c}>{clinicName(c)}, Imaging {provider(c)}</option>)}</select></label>
            <label>First day offline<select id="rg-from" value={from} onChange={e => fresh(() => setFrom(+e.target.value))}>{OFFSETS.map((_, d) => <option key={d} value={d}>{dayName(d)}</option>)}</select></label>
            <label>Scan days lost<select id="rg-length" value={outage.days} onChange={e => fresh(() => setLength(+e.target.value))}>{[1, 2, 3].filter(n => n <= 9 - from).map(n => <option key={n} value={n}>{n === 1 ? '1 day' : `${n} days`}</option>)}</select></label>
            <label>Example number<input id="rg-seed" inputMode="numeric" value={seed} onChange={e => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 6)); fresh(() => setSeed(n)) }} /></label>
            <button id="rg-another" onClick={() => fresh(() => setSeed(s => s + 1))}>Another example</button>
          </div>
          <p className="quiet">The example number decides every booking, date and answer, so the same number always replays the same drill. Example {OPENING} opens this page because the two methods end differently on it. Many examples tie.</p>
        </Section>
      </div>
      <div className="rg-side" ref={panel}><Panel note="A simulation. Nothing is booked.">
        {picked !== null && <motion.section key={`${id(picked)}-${stage}-${policy}`} className="rg-person" aria-label={`Details for ${id(picked)}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18, ease }}>
          <div className="rg-title"><h2>{id(picked)}</h2><Chip tone={mark[state(picked)][1]}>{mark[state(picked)][0]}</Chip><button id="rg-close" className="ghost" aria-label="Close details" onClick={() => setPicked(null)}><Icon name="x" /></button></div>
          <Facts rows={[['Before', slotName(world, world.people[picked].booked)], ['After', at[picked] === null ? stage ? 'No date. Staff will call.' : 'Not decided yet' : at[picked] === world.people[picked].booked ? 'The same slot' : <b>{slotName(world, at[picked]!)}</b>]]} />
          <h3>Why</h3><p id="rg-why">{stage === 0 && lost.includes(picked) ? 'Their scanner failed. Press the main button to look for a free slot they can use.' : because(world, outage, r, picked, upTo)}</p>
          <details><summary>What they told us</summary><Facts rows={[['Dates', list(world.people[picked].days.map(shortDay))], ['Clinics', list(world.people[picked].clinics.map(c => clinicName(c)))], ['Scan', world.people[picked].type === 1 ? 'Type 1, either provider' : 'Type 2, Imaging A only'], ['Earlier dates', world.people[picked].early ? 'Yes, please ask' : 'Did not ask']]} /></details>
        </motion.section>}
        {stage === 0 ? <section className="rg-list" aria-label="People who lost their scan"><h2>{lost.length ? `${people(lost.length)} lost their scan` : 'Nobody lost a scan'}</h2><p>{lost.length ? 'They are looked after before anyone else is offered anything.' : 'No one was booked on this scanner on these days.'}</p><ul>{lost.map(i => row(i, false))}</ul></section> : <>
          {without.length > 0 && <section className="rg-list rg-staff" id="rg-unresolved" aria-label="Needs staff"><h2>Needs staff: {without.length}</h2><p>No free slot worked. A person has to call them.</p><ul>{without.map(i => row(i, true))}</ul></section>}
          {found.length > 0 && <section className="rg-list" aria-label="New dates"><h3>New dates: {found.length}</h3><ul>{found.map(i => row(i, false))}</ul></section>}
          {stage === 2 && early.length > 0 && <section className="rg-list" aria-label="Came earlier by choice"><h3>Came earlier by choice: {early.length}</h3><ul>{early.map(i => row(i, false))}</ul></section>}</>}
      </Panel></div>
      <div className="work rg-more">
        <Compare world={world} outage={outage} results={results} times={times} ready={stage === 2} />
        <Many outage={outage} />
        <Section title="Event log" note="In the order it was done"><ol className="rg-log" id="rg-log" tabIndex={0} aria-label="Event log">{eventLog(world, outage, r).filter(e => e.step === 0 || (stage === 2 || e.step <= stage)).map((e, n) => <li key={n} className={e.bad ? 'bad' : ''}><span>{['Before', 'Step 1', 'Step 2', 'Step 2'][e.step]}</span><p>{e.text}</p></li>)}</ol></Section>
      </div>
    </div>
  )
}

const HEAD = 44, LANE = 34, ROW = 30
interface CalendarProps { world: World; outage: Outage; at: (number | null)[]; state: (i: number) => State; picked: number | null; pick: (i: number) => void }
/** One chip per person. A chip only travels when that person's slot changes. */
function Calendar({ world, outage, at, state, picked, pick }: CalendarProps) {
  const { slots, size } = world, rows = size.times.length, height = LANE + ROW * rows
  const cell = (i: number) => at[i] ?? world.people[i].booked
  const top = (id: number) => HEAD + slots[id].clinic * height + LANE + slots[id].time * ROW, left = (id: number) => `${slots[id].day / 9 * 100}%`
  const shown = world.people.flatMap((p, i) => p.cancelled ? [] : [i]), taken = new Set(at)
  const [focus, setFocus] = useState<number | null>(null), stop = focus ?? shown.find(i => state(i) === 'lost') ?? shown[0]
  const keys = (e: KeyboardEvent, i: number) => {
    const s = slots[cell(i)], where = shown.map(q => ({ q, s: slots[cell(q)] })), line = (x: typeof s) => x.clinic * rows + x.time
    const near = (f: (x: typeof s) => boolean, d: (x: typeof s) => number) => where.filter(x => x.q !== i && f(x.s)).sort((a, b) => d(a.s) - d(b.s))[0]?.q
    const to = e.key === 'ArrowRight' ? near(x => line(x) === line(s) && x.day > s.day, x => x.day) : e.key === 'ArrowLeft' ? near(x => line(x) === line(s) && x.day < s.day, x => -x.day)
      : e.key === 'ArrowDown' ? near(x => line(x) > line(s), x => (line(x) - line(s)) * 10 + Math.abs(x.day - s.day)) : e.key === 'ArrowUp' ? near(x => line(x) < line(s), x => (line(s) - line(x)) * 10 + Math.abs(x.day - s.day)) : undefined
    if (e.key.startsWith('Arrow')) e.preventDefault()
    if (to !== undefined) { setFocus(to); document.getElementById(`rg-person-${world.people[to].id}`)?.focus() }
  }
  const was = picked !== null && !world.people[picked].cancelled && cell(picked) !== world.people[picked].booked ? world.people[picked].booked : null
  let order = 0
  return (
    <div className="rg-cal" role="group" aria-label="Scan calendar. Use the arrow keys to move between people." style={{ height: HEAD + height * size.clinics }}>
      <div className="rg-days" style={{ height: HEAD }} aria-hidden="true">{OFFSETS.map((d, i) => <span key={d} className={i % 3 ? '' : 'week'}><small>{dayName(i).slice(0, 3)}</small><b>{12 + d}</b></span>)}</div>
      {Array.from({ length: size.clinics }, (_, c) => <div key={c} className="rg-lane" style={{ height }}>
        <p style={{ height: LANE }}><b>{clinicName(c)} clinic</b><span>Imaging {provider(c)}</span>{c === outage.clinic && <Chip tone="warn">Scanner offline {span(outage)}</Chip>}</p>
        {size.times.map((t, k) => <div key={t} className="rg-row" style={{ height: ROW }}><time>{t}</time>{slots.filter(s => s.clinic === c && s.time === k).map(s => <span key={s.id} className={`${s.day % 3 ? '' : 'week '}${offline(outage, s) ? 'off' : s.staffed && !taken.has(s.id) ? 'free' : ''}`}>{s.staffed && !offline(outage, s) && !taken.has(s.id) && <em>Free</em>}</span>)}</div>)}
      </div>)}
      <div className="rg-people">
        {was !== null && <i className="rg-was" style={{ top: top(was), left: left(was), height: ROW }} />}
        {shown.map(i => { const p = world.people[i], st = state(i), wait = st === 'new' || st === 'early' ? Math.min(order++ * .05, .3) : 0
          return <motion.div key={p.id} className="rg-spot" style={{ height: ROW, zIndex: st === 'plain' ? 1 : 2 }} initial={false} animate={{ top: top(cell(i)), left: left(cell(i)) }} transition={{ duration: .42, delay: wait, ease }}>
            <button id={`rg-person-${p.id}`} className={`rg-chip ${st}`} tabIndex={i === stop ? 0 : -1} aria-pressed={picked === i} onFocus={() => setFocus(i)} onKeyDown={e => keys(e, i)} onClick={() => pick(i)} aria-label={`${p.id}, ${slotName(world, cell(i))}. ${mark[st][0]}`}>
              {st !== 'plain' && <Icon name={st === 'lost' ? 'x' : st === 'new' ? 'check' : 'back'} size={12} />}<span><span className="rg-p">P-</span>{p.id.slice(2)}</span></button></motion.div> })}
      </div>
    </div>
  )
}

interface CompareProps { world: World; outage: Outage; results: Record<Policy, ReturnType<typeof solveRegion>>; times: Record<Policy, number> | null; ready: boolean }
function Compare({ world, outage, results, times, ready }: CompareProps) {
  const a = counts(world, results.ahead), f = counts(world, results.first), checks = policies.map(([p]) => validateRegion(world, outage, results[p]))
  const gained = results.first.unresolved.filter(i => !results.ahead.unresolved.includes(i)).map(i => world.people[i].id)
  const extra = a.optional === f.optional ? `Both let ${people(a.optional)} come earlier.` : `Look ahead let ${people(a.optional)} come earlier, first match ${f.optional}.`
  const finding = a.rehomed > f.rehomed ? `Look ahead found a date for ${list(gained)}${gained.length > 1 ? ', who' : ', who'} first match left without one.` : a.rehomed < f.rehomed ? 'First match ended with more new dates on this example.' : a.interrupted ? `A tie for the people who lost their scan. Both found ${a.rehomed} of ${a.interrupted} dates.` : 'Nobody lost a scan, so there is nothing to tell apart in step 1.'
  const rows: [string, ReactNode, ReactNode][] = [['Lost their scan', f.interrupted, a.interrupted], ['Have a new date', f.rehomed, a.rehomed], ['Need staff', f.unresolved, a.unresolved], ['Came earlier by choice', f.optional, a.optional], ['Days earlier in total', f.days, a.days],
    ['People asked', f.asked, a.asked], ['Offers made', f.offers, a.offers], ['Time to solve', times ? ms(times.first) : 'Not measured', times ? ms(times.ahead) : 'Not measured'], ['Result code', fingerprint(results.first), fingerprint(results.ahead)]]
  return <Section title="Same people, two methods" note={ready ? 'Same bookings and same answers' : undefined}>
    {!ready ? <p className="empty">Finish both steps above to compare the two methods on this example.</p> : <>
      <p id="rg-finding"><b>{finding}</b> {extra}</p>
      <div className="scroll"><table className="table rg-table" id="rg-compare"><thead><tr><th>Result</th><th>First match</th><th>Look ahead</th></tr></thead><tbody>{rows.map(([k, x, y]) => <tr key={k}><th scope="row">{k}</th><td>{x}</td><td>{y}</td></tr>)}</tbody></table></div>
      <p className="quiet">Time is the average of {RUNS} runs of each method, measured in this browser just now.</p></>}
    <details><summary>How each method works, and what is guaranteed</summary><ul className="plain">
      <li><b>First match.</b> People are handled in the order they are numbered. Each takes the first free slot they say yes to. Nothing is reconsidered. This is a simple rule with no guarantee.</li>
      <li><b>Look ahead.</b> It plans everyone together, asks, and plans again after each no. Dates are final only when every answer is a yes, so it can ask more people.</li>
      <li><b>Guaranteed for look ahead, step 1.</b> No other plan gives a new date to more interrupted people, using the slots free when the scanner failed and the answers people give.</li>
      <li><b>Guaranteed for look ahead, step 2.</b> Starting from those dates, it places the most people still waiting, then moves the most people earlier, then gains the most days.</li>
      <li><b>Not guaranteed.</b> The two steps are not planned as one, so a different step 1 could leave a better step 2. First match sometimes ends ahead for that reason.</li>
      <li>Nobody is ranked by medical need. Neither method knows anything about it.</li></ul></details>
    <details><summary>{checks.every(c => c.every(x => x.ok)) ? `All ${checks[0].length} rule checks pass for both methods` : 'A rule check failed'}</summary><p className="quiet">A separate check reads the finished plan and shares no code with either method.</p><ul className="rules">{checks[0].map((c, n) => <li key={c.id}><Tick ok={checks.every(x => x[n].ok)} label={checks.every(x => x[n].ok) ? 'Pass' : 'Fail'} /><span>{c.label}</span></li>)}</ul></details>
  </Section>
}

const batches: [string, string, number, Size][] = [['200', '200 examples', 200, REGIONAL], ['2000', '2,000 examples', 2000, REGIONAL], ['large', '25 large ones', 25, LARGE]]
interface Tally { done: number; more: number; tie: number; fewer: number; early: number; same: number; later: number; plans: number; broken: number; first: number; ahead: number; slowest: number; took: number }
const zero: Tally = { done: 0, more: 0, tie: 0, fewer: 0, early: 0, same: 0, later: 0, plans: 0, broken: 0, first: 0, ahead: 0, slowest: 0, took: 0 }
/** Works in slices of about 12 ms and then lets the page breathe, so scrolling and Stop keep working. */
function Many({ outage }: { outage: Outage }) {
  const [batch, setBatch] = useState('200'), [t, setT] = useState<Tally | null>(null), [busy, setBusy] = useState(false), job = useRef(0)
  const [, , total, size] = batches.find(b => b[0] === batch)!
  const clear = () => { job.current++; setBusy(false); setT(null) }
  useEffect(() => clear, [outage])
  const start = async () => {
    const mine = ++job.current, began = performance.now(); let x = { ...zero }
    setBusy(true); setT(x)
    while (x.done < total) {
      for (const slice = performance.now(); x.done < total && performance.now() - slice < 12;) {
        const w = makeWorld(x.done + 1, size), t0 = performance.now(), f = solveRegion(w, outage, 'first'), t1 = performance.now(), a = solveRegion(w, outage, 'ahead'), t2 = performance.now()
        const cf = counts(w, f), ca = counts(w, a), d = Math.sign(ca.rehomed - cf.rehomed), e = Math.sign(ca.optional - cf.optional)
        x = { ...x, done: x.done + 1, more: x.more + +(d > 0), tie: x.tie + +!d, fewer: x.fewer + +(d < 0), early: x.early + +(e > 0), same: x.same + +!e, later: x.later + +(e < 0), plans: x.plans + 2,
          broken: x.broken + [f, a].filter(r => validateRegion(w, outage, r).some(c => !c.ok)).length, first: x.first + t1 - t0, ahead: x.ahead + t2 - t1, slowest: Math.max(x.slowest, t2 - t1) }
      }
      x = { ...x, took: performance.now() - began }; setT(x)
      await new Promise(done => setTimeout(done))
      if (job.current !== mine) return
    }
    setBusy(false)
  }
  const halt = () => { job.current++; setBusy(false) }
  const bars = (rows: [string, number][]) => <div className="hbars rg-bars">{rows.map(([n, v]) => <div key={n}><span>{n}</span><div><i className={v === Math.max(...rows.map(r => r[1])) ? 'top' : ''} style={{ width: `${v / Math.max(1, t!.done) * 100}%` }} /></div><b>{v}</b></div>)}</div>
  return <Section title="Is this example typical?" note={`${clinicName(outage.clinic)} scanner, ${span(outage)}`}>
    <p>One example proves little. Run the same outage on many and count how often each method does better.</p>
    <div className="rg-many"><div className="seg wrap" role="group" aria-label="How many examples">{batches.map(([k, n]) => <button key={k} id={`rg-size-${k}`} aria-pressed={batch === k} onClick={() => { clear(); setBatch(k) }}>{n}</button>)}</div>
      {busy ? <button id="rg-stop" onClick={halt}>Stop</button> : <button id="rg-many" onClick={() => void start()}>{t ? 'Run again' : 'Run them'}</button>}</div>
    {batch === 'large' && <p className="quiet">A size experiment: 12 clinics and 500 people in each example.</p>}
    {t && <div className="rg-tally" id="rg-tally" data-done={t.done} data-busy={busy}>
      <progress max={total} value={t.done} aria-label="Examples finished" /><p className="quiet" role={busy ? undefined : 'status'}>{t.done.toLocaleString('en-US')} of {total.toLocaleString('en-US')} {busy ? 'done' : t.done < total ? 'done, then stopped' : 'finished'}</p>
      <h3>New dates for people who lost their scan</h3>{bars([['Look ahead found more', t.more], ['A tie', t.tie], ['First match found more', t.fewer]])}
      <h3>People who came earlier by choice</h3>{bars([['Look ahead moved more', t.early], ['The same', t.same], ['First match moved more', t.later]])}
      {!busy && t.done > 0 && <p className="quiet" id="rg-measured">{t.broken ? `${t.broken} of ${t.plans} plans broke a rule.` : `All ${t.plans.toLocaleString('en-US')} plans passed every rule check.`} Measured in this browser: {(t.took / 1000).toFixed(1)} seconds in all. First match averaged {ms(t.first / t.done)}, look ahead {ms(t.ahead / t.done)}, slowest {ms(t.slowest)}.</p>}
    </div>}
    <p className="quiet">These are software tests on made-up people. They say nothing about how often a real clinic would benefit.</p>
  </Section>
}
