import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useReducer, useRef, type ReactNode } from 'react'
import { hhmm } from '@thirdturn/domain/fixture.ts'
import { BOOKED, DATE, PAID, RULES, SCANS, asks, cases, chosen, ladder, latestFinish, newDay, nextAsk, outcome, step, type Day, type Facts, type Name, type Outcome, type RouteId, type Step } from '@thirdturn/domain/sameday.ts'
import { Chip, Facts as Rows, Icon, Panel, Section, Tick, ease, list, word, type Tone } from '@thirdturn/ui/ui.tsx'
import './sameday.css'

const FROM = 495, TO = 780, EARLIEST = 510, LATEST = 600, move = { duration: .4, ease }
const at = (t: number) => `${(t - FROM) / (TO - FROM) * 100}%`
const wide = (m: number) => `${m / (TO - FROM) * 100}%`
const title: Record<RouteId, string> = { shuttle: 'Usual shuttle', paid: 'Earlier paid ride' }
const minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`
const soon = word(DATE.weeksSooner).toLowerCase()
const brief = (o: Outcome) => ({ finish: 'No way home after the visit', refused: 'Mina said no', fare: 'More than Mina would pay', arrival: `Needs to arrive by ${hhmm(o.deadline)}` })[o.reason!]
const steps = ['Choose a way', 'Ask each person', 'Staff confirm']

function headline(d: Day, o: Outcome | null, both: Outcome[], ask: Name | null): [string, string, string, Tone] {
  const working = both.filter(b => b.works), keeps = `Mina keeps ${DATE.now}`
  if (d.receipt) return [`Mina’s visit moved to ${DATE.early}`, `Confirmed in this simulation, ${soon} weeks sooner than ${DATE.now}.`, 'Confirmed', 'ok']
  if (!working.length) return [keeps, both[0].reason === 'finish' ? both[0].why : `Neither way works. ${both.map(b => b.why).join(' ')}`, 'Nothing fits', 'warn']
  if (!o) return [`Mina could be seen ${soon} weeks sooner`, `The specialist has an opening on ${DATE.early} at ${hhmm(RULES.specialist)}, but Mina needs a scan that same morning. The only free scan is at ${hhmm(SCANS[0])}, and the usual shuttle arrives at ${hhmm(d.facts.shuttle)}.`, 'Needs a scan', 'accent']
  if (!o.works) return [`${title[o.id]} does not work now`, `${o.why} The other way still works.`, 'Try the other way', 'warn']
  if (!ask) return ['Everyone affected said yes', `Staff make the final decision. Until then Mina keeps ${DATE.now}.`, 'Ready to confirm', 'ok']
  const who = o.others.length ? `if ${list(['Mina', ...o.others])} ${o.others.length > 1 ? 'all' : 'both'} say yes` : 'if Mina says yes'
  return [o.fare ? `CAD ${o.fare}, and nobody else has to move` : o.others.length ? `Free, but ${word(o.others.length).toLowerCase()} other ${o.others.length > 1 ? 'people have' : 'person has'} to move` : 'Free, and nobody else has to move',
    `This works ${who}. Until then Mina keeps ${DATE.now}.`, 'Needs a yes', 'accent']
}

const Block = ({ start, end, kind, children }: { start: number; end: number; kind: string; children: ReactNode }) =>
  <motion.div className={`sd-block ${kind}`} initial={false} animate={{ left: at(start), width: wide(end - start) }} transition={move}><i /><span>{children}</span></motion.div>
const Fade = ({ children }: { children: ReactNode }) => <motion.div className="sd-fade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2, ease }}>{children}</motion.div>
/** One line per minute, taller on the quarter and half hour. */
const ruler = [1, 5, 15, 30].map((n, i) => Array.from({ length: TO - FROM + 1 }, (_, m) => m).filter(m => (FROM + m) % n === 0 && !(i < 3 && (FROM + m) % [5, 15, 30][i] === 0)).map(m => `M${m} 14V${[10, 7, 4, 0][i]}`).join(''))

function Timeline({ d, o }: { d: Day; o: Outcome | null }) {
  const arrive = o?.arrive ?? d.facts.shuttle, limit = o ? o.deadline : SCANS[0] - RULES.checkIn, late = Math.max(0, arrive - limit)
  const v = o?.visit ?? null, missed = d.facts.finish > latestFinish, paid = o?.id === 'paid'
  const arriving = `${paid ? 'Paid ride' : 'Shuttle'} ${hhmm(arrive)}`
  const off = o?.reason === 'fare' ? 'over budget' : o?.reason === 'refused' ? 'not wanted' : late ? `${late} min too late` : ''
  const note = (n: 'Bilal' | 'Jo') => d.facts.declines.includes(n) ? `Said no, stays at ${hhmm(BOOKED[n])}`
    : !o ? `Booked at ${hhmm(BOOKED[n])}` : !o.others.includes(n) ? n === 'Jo' && !d.facts.interpreter ? 'Stays, no interpreter earlier' : 'Not affected'
    : d.receipt ? 'Moved 30 min earlier' : d.yes.includes(n) ? 'Said yes, 30 min earlier' : '30 min earlier, needs a yes'
  const read = [`${arriving}${off ? `, ${off}` : ''}.`, v ? `Mina: scan ${hhmm(v.scan)}, results ready ${hhmm(v.atDesk)}, specialist ${hhmm(v.specialist)}, ride home ${hhmm(v.pickup)}.` : `Mina: no scan that morning. Free scan at 09:00, specialist free at ${hhmm(RULES.specialist)}.`,
    ...(o?.people ?? []).slice(1).map(p => p.after === p.before ? `${p.name} stays at ${hhmm(p.before!)}.` : `${p.name} moves from ${hhmm(p.before!)} to ${hhmm(p.after!)}.`)].join(' ')
  return <div className="sd-scroll" tabIndex={0} role="group" aria-label={`Morning of ${DATE.early}`}><p className="sr">{read}</p>
    <div className="sd-day" aria-hidden="true">
      <div className="sd-lane sd-axis"><b /><div>{Array.from({ length: 10 }, (_, i) => EARLIEST + i * 30).map(t => <span key={t} style={{ left: at(t) }}>{hhmm(t)}</span>)}
        <svg viewBox={`0 0 ${TO - FROM} 14`} preserveAspectRatio="none">{ruler.map((p, i) => <path key={i} d={p} className={i === 3 ? 'big' : ''} />)}</svg></div></div>
      <div className="sd-lane sd-rides"><b>Rides</b><div>
        {late > 0 && <motion.i className="sd-late" initial={false} animate={{ left: at(limit), width: wide(late) }} transition={move} />}
        <motion.i className={`sd-ride ${off ? 'bad' : ''}`} initial={false} animate={{ left: at(arrive) }} transition={move}><span>{arriving}{off && `, ${off}`}</span></motion.i>
        <i className={`sd-ride sd-home ${missed ? 'bad' : ''}`} style={{ left: at(RULES.pickup) }}><span>Ride home {hhmm(RULES.pickup)}{missed && ', missed'}</span></i></div></div>
      <div className="sd-lane sd-mina"><b>Mina</b><div>{SCANS.map(s => <i key={s} className="sd-band" style={{ left: at(s), width: wide(RULES.scan) }} />)}
        <AnimatePresence initial={false}>{v ? <Fade key="on">
          <Block start={v.scan} end={v.scanEnds} kind="on">{hhmm(v.scan)}</Block><Block start={v.scanEnds} end={v.atDesk} kind="thin">Results</Block></Fade>
          : <Fade key="off"><Block start={SCANS[0]} end={SCANS[0] + RULES.scan} kind="free">Free</Block></Fade>}</AnimatePresence>
        <Block start={RULES.specialist} end={d.facts.finish} kind={'long ' + (v ? 'on' : missed ? 'bad' : 'free')}>{v ? 'Specialist 11:00' : missed ? `Until ${hhmm(d.facts.finish)}` : 'Specialist free'}</Block></div></div>
      {(['Bilal', 'Jo'] as const).map(n => { const now = o?.people.find(p => p.name === n)!.after ?? BOOKED[n], moved = now !== BOOKED[n]; return (
        <div key={n} className="sd-lane"><b>{n}</b><div>{SCANS.map(s => <i key={s} className="sd-band" style={{ left: at(s), width: wide(RULES.scan) }} />)}
          {moved && <><Block start={BOOKED[n]} end={BOOKED[n] + RULES.scan} kind="was">{hhmm(BOOKED[n])}</Block><motion.i className="sd-trail" initial={{ width: 0 }} animate={{ width: wide(BOOKED[n] - now - RULES.scan) }} transition={move} style={{ right: `calc(100% - ${at(BOOKED[n])})` }} /></>}
          <Block start={now} end={now + RULES.scan} kind={moved ? 'on' : 'booked'}>{hhmm(now)}</Block>
          <span className="sd-note" style={{ left: at(633) }}>{note(n)}</span></div></div>) })}
    </div></div>
}

function Option({ o, d, send, hint }: { o: Outcome; d: Day; send: (s: Step) => void; hint: boolean }) {
  const on = d.pick === o.id
  return <button id={`sd-pick-${o.id}`} className={hint && o.works ? 'sd-hint' : ''} aria-pressed={on} disabled={!!d.receipt} onClick={() => send({ type: 'pick', route: o.id })}>
    <span className="sd-name"><i>{on && <Icon name="check" size={12} />}</i>{title[o.id]}<strong>{o.fare ? `CAD ${o.fare}` : 'Free'}</strong></span>
    <span className="sd-line">Arrives {hhmm(o.arrive)}{o.visit && `, scan at ${hhmm(o.visit.scan)}`}</span>
    <span className="sd-line">{!o.works ? `Mina keeps ${DATE.now}` : o.others.length ? <><b>{o.others.length} other {o.others.length > 1 ? 'people move' : 'person moves'}</b>: {o.people.filter(p => o.others.includes(p.name as 'Jo')).map(p => `${p.name} ${hhmm(p.before!)} to ${hhmm(p.after!)}`).join(', ')}</> : <b>Nobody else moves</b>}</span>
    <span className={`sd-verdict ${o.works ? '' : 'bad'}`}><Tick ok={o.works} label={o.works ? 'Can work' : 'Does not work'} />{on && d.receipt ? 'Confirmed in this simulation' : !o.works ? brief(o) : o.fare ? `Works if Mina agrees to CAD ${o.fare}` : o.others.length ? `Works if all ${asks(o).length === 3 ? 'three' : 'two'} say yes` : 'Works if Mina says yes'}</span>
  </button>
}

/** What each person would be asked. It never mentions anyone else. */
function Question({ who, o }: { who: Name; o: Outcome }) {
  const p = o.people.find(p => p.name === who)!
  return <blockquote className="sd-ask"><span>What {who} would see</span>{who === 'Mina'
    ? <><p>Could you come on {DATE.early}? Scan at {hhmm(o.visit!.scan)}, specialist at {hhmm(RULES.specialist)}, ride home at {hhmm(RULES.pickup)}.</p><p>{o.fare ? <>The ride there arrives at {hhmm(o.arrive)} and <b>costs you CAD {o.fare}</b>.</> : <>Your usual shuttle arrives at {hhmm(o.arrive)}. It costs nothing.</>}</p><p>If you say no, you keep {DATE.now}.</p></>
    : <><p>Could your scan start at <b>{hhmm(p.after!)}</b> instead of {hhmm(p.before!)}?{who === 'Jo' && ' The interpreter will be there.'}</p><p>If you say no, you keep {hhmm(p.before!)}.</p></>}</blockquote>
}

function Seg<T>({ label, value, options, set, off }: { label: string; value: T; options: [string, string, T][]; set: (v: T) => void; off: boolean }) {
  return <div className="sd-fact"><span>{label}</span><div className="seg wrap" role="group" aria-label={label}>{options.map(([id, text, v]) => <button key={id} id={`sd-${id}`} aria-pressed={v === value} disabled={off} onClick={() => set(v)}>{text}</button>)}</div></div>
}

export function SameDay() {
  const [d, send] = useReducer(step, undefined, newDay)
  const f = d.facts, off = !!d.receipt, o = chosen(d), ask = nextAsk(d)
  const both = (['shuttle', 'paid'] as const).map(id => outcome(id, f, d.refused)), other = both.find(b => b.id !== d.pick && b.works)
  const [h1, sub, chip, tone] = headline(d, o, both, ask)
  const phase = d.receipt ? 'done' : !o ? 'choose' : !o.works ? 'fails' : ask ? 'ask' : 'ready', now = { choose: 0, fails: 0, ask: 1, ready: 2, done: 3 }[phase]
  const set = (facts: Partial<Facts>, pick?: RouteId) => send({ type: 'set', facts, pick })
  const day = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null), top = useRef<HTMLElement>(null), last = useRef('')
  const shown = `${phase}${d.pick}${ask}`
  useEffect(() => { // Keep keyboard users in the panel when its button is replaced.
    if (last.current && last.current !== shown && document.activeElement === document.body) head.current?.focus({ preventScroll: true })
    last.current = shown
  }, [shown])
  const reveal = () => { // The change happens in the timeline, so bring it back into view when it is not.
    const box = day.current?.getBoundingClientRect(); if (!box || box.top > 60 && box.bottom < innerHeight - 90) return
    if (matchMedia('(max-width: 1120px)').matches) day.current!.scrollIntoView({ behavior: 'smooth', block: 'center' }); else top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const show = (s: Step) => { send(s); reveal() }
  const agree = (n: 'Bilal' | 'Jo', yes: boolean) => set({ declines: yes ? f.declines.filter(x => x !== n) : [...f.declines.filter(x => x !== n), n] })
  const cta = (id: string, text: string, s: Step, scroll = false) => <button id={id} className="primary sd-next" onClick={() => scroll ? show(s) : send(s)}>{text}</button>
  const again = <button id="sd-reset" onClick={() => show({ type: 'reset' })}><Icon name="reset" />Start again</button>

  let h2 = '', body: ReactNode = null, actions: ReactNode = null
  if (phase === 'choose') {
    const first = both.find(b => b.works)
    h2 = first ? 'Two ways to fix it' : 'Nothing fits'
    body = first ? <><p>Pick one and watch the morning rearrange itself.</p><ul className="checks">{both.map(b => <li key={b.id} className={b.works ? '' : 'bad'}><Tick ok={b.works} /><p><b>{title[b.id]}</b><span>{!b.works ? b.why : b.fare ? `Costs Mina CAD ${b.fare}. Leaves everyone else alone.` : b.others.length ? `Costs nothing. Asks ${list(b.others)} to come 30 minutes earlier.` : 'Costs nothing and leaves everyone else alone.'}</span></p></li>)}</ul></> : <p>{both[0].why}</p>
    actions = first ? cta('sd-start', `Try the ${title[first.id].toLowerCase()}`, { type: 'pick', route: first.id }, true) : again
  } else if (phase === 'fails') {
    h2 = o!.reason === 'refused' ? 'Mina said no to this one' : 'Why it does not work'
    body = <><p>{o!.why}</p><p className="flag">Nothing changes for anyone. Mina keeps {DATE.now}.</p>
      {o!.reason === 'finish' && <button id="sd-fix" onClick={() => show({ type: 'set', facts: { finish: latestFinish } })}>See it with a {hhmm(latestFinish)} finish</button>}
      {!d.refused.includes('shuttle') && both[0].reason === 'arrival' && <button id="sd-fix" onClick={() => show({ type: 'set', facts: { shuttle: both[0].deadline }, pick: 'shuttle' })}>See it with a {hhmm(both[0].deadline)} shuttle</button>}</>
    actions = other ? cta('sd-other', `Try the ${title[other.id].toLowerCase()}`, { type: 'pick', route: other.id }, true) : <button id="sd-reset" className="primary sd-next" onClick={() => show({ type: 'reset' })}>Start again</button>
  } else if (phase === 'done') {
    const r = d.receipt!
    h2 = 'Simulated receipt'
    body = <><div className="receipt" id="sd-receipt"><Rows rows={[['Reference', r.id], ['Mina', `${DATE.early}, scan ${hhmm(r.visit.scan)}, specialist ${hhmm(r.visit.specialist)}`], ...r.people.slice(1).map((p): [string, ReactNode] => [p.name, p.after === p.before ? `Stays at ${hhmm(p.before!)}` : `${hhmm(p.before!)} to ${hhmm(p.after!)}`]), ['Way there', `${title[r.route]}, ${hhmm(outcome(r.route, f).arrive)}`], ['Fare', r.fare ? `CAD ${r.fare}, agreed by Mina, not charged` : 'CAD 0']]} /></div>
      <p>Now try a case where it fails. Mina should keep {DATE.now} every time.</p></>
    actions = <button id="sd-reset" className="primary sd-next" onClick={() => show({ type: 'reset' })}>Start again</button>
  } else {
    h2 = ask ? `Ask ${ask}` : 'Final staff decision'
    body = <>{d.cleared && <p className="flag">The plan changed, so earlier answers were cleared.</p>}
      {ask ? <Question who={ask} o={o!} /> : <Rows rows={[['Mina', `${DATE.now} to ${DATE.early}`], ...o!.others.map((n): [string, ReactNode] => [n, `${hhmm(BOOKED[n])} to ${hhmm(o!.people.find(p => p.name === n)!.after!)}`]), ['Fare', `CAD ${o!.fare}`]]} />}
      <ul className="sd-people">{asks(o!).map(n => <li key={n}><b>{n}</b><Chip tone={d.yes.includes(n) ? 'ok' : n === ask ? 'accent' : ''}>{d.yes.includes(n) ? 'Said yes' : n === ask ? 'Asking now' : 'Waiting'}</Chip></li>)}</ul></>
    actions = ask ? <><button id="sd-no" onClick={() => send({ type: 'answer', who: ask, yes: false })}>{ask} says no</button>{cta('sd-yes', `${ask} says yes`, { type: 'answer', who: ask, yes: true })}</> : cta('sd-confirm', 'Confirm this plan', { type: 'confirm' })
  }

  return <div className="split sd-page">
    <div className="work sd-main">
      <header className="head sd-top" ref={top}><div><h1>{h1}</h1><p>{sub}</p></div><Chip tone={tone}>{chip}</Chip></header>
      <p className="sr" role="status">{h1}. {sub}</p>
      <ol className="sd-steps" aria-label="Progress">{steps.map((s, i) => <li key={s} className={i < now ? 'past' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}>{s}</li>)}</ol>
      <Section title={`The morning of ${DATE.early}`} note={d.receipt ? 'Confirmed in this simulation' : o?.works ? 'Proposed, not booked' : 'As it stands'}><div ref={day}><Timeline d={d} o={o} /></div></Section>
      <Section title="Two ways to do it" note={phase === 'choose' ? 'Press one' : undefined}><div className="sd-options" role="group" aria-label="Way to get Mina there">{both.map(b => <Option key={b.id} o={b} d={d} send={show} hint={phase === 'choose'} />)}</div></Section>
    </div>
    <Panel actions={actions}>
      <motion.div className="pin" key={shown} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18, ease }}><h2 ref={head} tabIndex={-1}>{h2}</h2>{body}</motion.div>
      <p className="quiet sd-safe">You answer for everyone here. Nobody is contacted, no ride is booked and no payment is taken.</p>
    </Panel>
    <div className="work sd-more">
      <Section title="Try a case that should fail" note={`Mina keeps ${DATE.now}`}><ul className="sd-cases">{cases.map(c => <li key={c.id}><button id={`sd-case-${c.id}`} onClick={() => show({ type: 'case', id: c.id })}><b>{c.label}</b><span>{c.note}</span><Icon name="play" size={14} /></button></li>)}</ul></Section>
      <Section title="Change one fact" note={off ? 'Start again to change facts' : 'Both ways are worked out again'}>
        <ul className="sd-live">{both.map(b => <li key={b.id} className={b.works ? '' : 'bad'}><Tick ok={b.works} label={b.works ? 'Can work' : 'Does not work'} /><b>{title[b.id]}</b><span>{b.works ? b.others.length ? `${list(b.others)} ${b.others.length > 1 ? 'move' : 'moves'}` : 'Nobody else moves' : brief(b)}</span></li>)}</ul>
        <div className="sd-shuttle"><label htmlFor="sd-arrive">Usual shuttle arrives</label><output htmlFor="sd-arrive">{hhmm(f.shuttle)}</output>
          <div className="sd-range"><button id="sd-earlier" aria-label="−1 minute" disabled={off || f.shuttle <= EARLIEST} onClick={() => set({ shuttle: f.shuttle - 1 })}>−1</button>
            <input id="sd-arrive" type="range" min={EARLIEST} max={LATEST} value={f.shuttle} disabled={off} aria-valuetext={hhmm(f.shuttle)} onChange={e => set({ shuttle: +e.target.value })} />
            <button id="sd-later" aria-label="+1 minute" disabled={off || f.shuttle >= LATEST} onClick={() => set({ shuttle: f.shuttle + 1 })}>+1</button></div>
          <ul>{ladder(f).map((r, i, all) => <li key={r.latest} className={f.shuttle <= r.latest && (i === 0 || f.shuttle > all[i - 1].latest) ? 'on' : ''}>By <b>{hhmm(r.latest)}</b> {r.moves.length ? `${list(r.moves)} ${r.moves.length > 1 ? 'move' : 'moves'}` : 'nobody moves'}</li>)}<li className={f.shuttle > ladder(f).at(-1)!.latest ? 'on bad' : ''}>After that it is too late</li></ul></div>
        <div className="sd-facts">
          <Seg label="Bilal, scan at 09:30" value={!f.declines.includes('Bilal')} off={off} set={v => agree('Bilal', v)} options={[['bilal-ask', 'Can be asked', true], ['bilal-no', 'Says no', false]]} />
          <Seg label="Jo, scan at 10:00" value={!f.declines.includes('Jo')} off={off} set={v => agree('Jo', v)} options={[['jo-ask', 'Can be asked', true], ['jo-no', 'Says no', false]]} />
          <Seg label="Jo’s interpreter at 09:30" value={f.interpreter} off={off} set={interpreter => set({ interpreter })} options={[['interpreter-yes', 'Available', true], ['interpreter-no', 'Not available', false]]} />
          <Seg label="Most Mina would pay" value={f.budget} off={off} set={budget => set({ budget })} options={[['pay-ask', 'Not asked', null], ['pay-0', 'CAD 0', 0], ['pay-18', 'CAD 18', PAID.fare], ['pay-30', 'CAD 30', 30]]} />
          <Seg label="Visit ends by" value={f.finish} off={off} set={finish => set({ finish })} options={[720, latestFinish, 780].map(t => [`finish-${t}`, hhmm(t), t])} />
        </div>
        <details><summary>Rules that stay the same</summary><ul className="plain"><li>Scan check-in closes {minutes(RULES.checkIn)} before the scan. A scan takes {minutes(RULES.scan)}.</li><li>Results and the walk over take {minutes(RULES.results)}. Specialist check-in closes at {hhmm(RULES.deskCloses)}.</li><li>Bilal and Jo can be asked to come {minutes(RULES.shift)} earlier at most, never later. Jo needs an interpreter.</li><li>The ride home leaves at {hhmm(RULES.pickup)}. Mina needs {minutes(RULES.toPickup)} to reach it.</li><li>This is a separate example. Its numbers are not part of the weekly results.</li></ul></details>
      </Section>
    </div>
  </div>
}
