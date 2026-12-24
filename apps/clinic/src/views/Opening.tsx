import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { names, type Person } from '@thirdturn/domain/kit.ts'
import { CUTOFF, cad, clockLabel, hhmm, rideRequest } from '@thirdturn/domain/fixture.ts'
import { checks, edges, plan as planOf, smallestChange, sweep, type Plan, type Hold } from '@thirdturn/domain/schedule.ts'
import { inputs, phase, type Phase, type Room } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Panel, Section, Tick, day, ease, list, word, type Tone } from '@thirdturn/ui/ui.tsx'
import { Arrivals, Board } from './Board.tsx'
import { Dispatch } from './Dispatch.tsx'
import { Pair } from './Pair.tsx'
import { Bookings, Lost, Outcome, lostTitle, useRecovery } from './Recovery.tsx'
import type { Live } from '../desk.ts'
import type { Go, Send } from '../App.tsx'

interface Props { room: Room; now: number; send: Send; go: Go; left: string; live: Live | null; openConditions: () => void; reset: () => void }
const status: Record<Phase, [string, Tone, number]> = {
  blocked: ['Blocked', 'warn', 0], found: ['Change found', 'accent', 0], consent: ['Needs permission', 'accent', 1], denied: ['Contact refused', '', 1],
  waiting: ['Waiting for partner', 'accent', 2], unavailable: ['No ride', 'warn', 2], short: ['Does not fit', 'warn', 2], expired: ['Offer expired', 'warn', 2],
  voting: ['Waiting for answers', 'accent', 3], ready: ['Ready to confirm', 'ok', 4], whatif: ['What-if', '', 0], unknown: ['Outcome unknown', 'warn', 4], done: ['Confirmed', 'ok', 5], disrupted: ['Needs staff', 'warn', 5]
}
const steps = ['Check', 'Permission', 'Partner reply', 'Patient answers', 'Staff confirmation']
export const statusOf = (r: Room, now: number): [string, Tone, number] => { const ph = phase(r, now); return ph === 'short' && scanOff(r) ? ['Paused', 'warn', 2] : status[ph] }

const dayWords: Record<number, string> = { 7: 'Seven', 14: 'Fourteen', 21: 'Twenty-one', 28: 'Twenty-eight' }
const scanOff = (r: Room) => !r.facts.scanner7 && !r.receipt
function headline(ph: Phase, r: Room, p: Plan, arrive: number, delta: number | null, best: number): [string, string] {
  const safe = 'Every current booking stays as it is.'
  const late = arrive - CUTOFF
  const movers = list(p.gains.map(g => g.person))
  switch (ph) {
    case 'blocked': return ['January 7 is open and nobody can take it', late > 0 ? `A patient cancelled, so a scan and a specialist are free. Only Mina is cleared for that day, and Mina’s shuttle arrives ${late} minutes after check-in closes.` : 'Only Mina is cleared for that day, and something other than the shuttle is in the way.']
    case 'found': case 'consent': case 'denied':
      return delta === null ? ['An earlier shuttle would not help.', `Something else is in the way. ${safe}`]
        : [`${word(delta) === String(delta) && delta === 10 ? 'Ten' : word(delta)} minutes would unlock ${word(best).toLowerCase()} earlier ${best === 1 ? 'visit' : 'visits'}.`, `Nobody has been contacted about dates. ${safe}`]
    case 'waiting': return ['The question is with the dispatcher.', `Can the shuttle arrive by 08:50? ${safe}`]
    case 'unavailable': return ['No earlier ride today.', `The dispatcher said no, so the opening stays unused. ${safe}`]
    case 'expired': return ['The ride offer ran out.', `An old offer cannot be used. Ask again for a fresh one. ${safe}`]
    case 'short': return scanOff(r) && late <= 0 ? ['The scanner is offline. The plan is paused.', `The ride still fits, but January 7 needs a scan first. ${safe}`] : late > 0 ? [`${late === 1 ? 'One minute' : `${late} minutes`} late. Still nobody.`, `${hhmm(arrive)} misses the 08:50 check-in, so the whole chain stays shut. ${safe}`]
      : r.declines.includes('Mina') ? ['Mina keeps January 14.', `Only Mina is cleared for January 7, so the date stays open. Nobody asked why. ${safe}`]
      : r.holds?.some(h => h.who === 'Mina' && h.to === 0) ? r.holds.some(h => h.who === 'Mina' && h.what === 'date') ? ['Mina cannot come on January 7.', `Mina is the only person cleared for it, so the date stays open. ${safe}`] : ['Mina asked for a check first.', `January 7 waits until staff sort out one detail for Mina. ${safe}`]
      : ['The ride fits. Nobody can move.', `Another condition blocks January 7. ${safe}`]
    case 'voting': if (r.before && r.declines.length) {
      const who = r.declines.at(-1)!, was = r.before.reduce((n, g) => n + g.days, 0)
      return [p.waitDays === was ? `${who} stays put. Still ${p.waitDays} days gained.` : `${who} stays put. ${word(p.earlier)} can still move.`, `${movers} can still come earlier. ${who}’s booking never moved, and nobody asked why.`]
    } return [`${word(p.earlier)} ${p.earlier === 1 ? 'person' : 'people'} could come earlier.`, `The ride fits. These dates are proposed, nothing is booked. ${safe}`]
    case 'ready': return ['Everyone affected said yes.', 'The clinic makes the final decision. Bookings change only when staff confirm.']
    case 'whatif': return [p.earlier ? `What if? ${word(p.earlier)} ${p.earlier === 1 ? 'person' : 'people'} could move.` : 'What if? Nobody could move.', `A test at ${hhmm(arrive)}. No provider was contacted and it cannot be approved.`]
    case 'unknown': return ['The reply was lost.', 'We do not know yet whether the change was applied. Look up the receipt. Do not send it again.']
    case 'disrupted': { const l = lostTitle(r); return [`${l.who}’s ${l.what} was cancelled.`, `${l.who}’s date has not changed and the receipt still stands. Staff need to arrange the ${l.what} again.`] }
    case 'done': return [`${word(p.earlier)} ${p.earlier === 1 ? 'person' : 'people'}. ${dayWords[p.waitDays] ?? p.waitDays} fewer days of waiting.`, `${day(p.open).replace('Jan', 'January').replace('Feb', 'February')} is now available for another patient. Confirmed in this simulation.`]
  }
}

/** One line that always says where the schedule stands. */
const boardNote = (ph: Phase, r: Room, p: Plan, fits: boolean): string => ({
  blocked: 'Waiting for a feasible option', found: fits ? 'Preview available, awaiting partner' : 'No ride time would help', consent: 'Awaiting staff permission', denied: 'Nothing was sent', waiting: 'Waiting for dispatcher',
  unavailable: 'No earlier ride offered', short: scanOff(r) ? 'Paused, every booking is safe' : 'No change is possible with this', expired: 'Paused, the offer ran out', voting: r.votes.length ? `${r.votes.length} of ${p.earlier} approvals received` : 'Proposed schedule', ready: `${p.earlier} of ${p.earlier} approvals received`,
  whatif: 'A test, cannot be approved', unknown: 'Checking the record', done: 'Schedule confirmed', disrupted: 'Dates stand, one service needs staff' } satisfies Record<Phase, string>)[ph]
type Cell = [text: string, note: string, state: '' | 'bad' | 'on' | 'ok']
/** The whole case in one line: what is wrong, what would fix it, and what that gives people. */
function Case({ ph, room, plan, arrive, late, hit, rideOnly }: { ph: Phase; room: Room; plan: Plan; arrive: number; late: number; hit: ReturnType<typeof smallestChange>; rideOnly: boolean }) {
  const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`, asked = room.provider.asked
  const problem: Cell = late > 0 ? [`Shuttle arrives ${hhmm(arrive)}`, `Check-in closes 08:50, so it is ${late} ${late === 1 ? 'minute' : 'minutes'} late`, 'bad'] : ph === 'expired' ? ['The ride offer ran out', 'An old offer is never used', 'bad'] : !plan.earlier && ph !== 'done' ? scanOff(room) ? ['Scanner offline', 'The ride itself fits', 'bad'] : ['Something else is in the way', 'The ride itself fits', 'bad'] : [`Shuttle arrives ${hhmm(arrive)}`, 'In time for check-in at 08:50', 'ok']
  const fix: Cell = ph === 'blocked' ? ['Not worked out yet', rideOnly ? 'Press “Find the smallest change”' : 'Check the conditions first', ''] : !hit && !room.seen ? ['No earlier ride would help', 'Another condition has to change', 'bad']
    : ph === 'unavailable' ? ['No earlier ride', 'The ride desk said no', 'bad'] : room.seen ? [`Ride desk offered ${room.seen.arrive}`, late > 0 ? 'Not enough. It can still change' : ph === 'expired' ? 'Ask for a fresh offer' : room.receipt ? 'Accepted when staff confirmed' : 'An offer, not reserved yet', late > 0 || ph === 'expired' ? 'bad' : 'ok']
    : [`Arrive ${hit?.delta ?? 10} minutes earlier`, asked && ph === 'waiting' ? 'Asked. Waiting for the ride desk' : ph === 'denied' ? 'You chose not to ask' : 'The smallest change that helps', 'on']
  const result: Cell = room.receipt && !room.unknown ? [`${people(plan.earlier)} moved`, `${plan.waitDays} days of waiting gone`, 'ok'] : plan.earlier ? [`${people(plan.earlier)}, ${plan.waitDays} days sooner`, ph === 'whatif' ? 'Only a test' : `${room.votes.length} of ${plan.earlier} said yes so far`, 'on']
    : ph !== 'blocked' && hit && !room.seen && ph !== 'unavailable' ? [`${people(hit.plan.earlier)}, ${hit.plan.waitDays} days sooner`, 'If the ride desk agrees', 'on'] : ['Nobody can move yet', 'Four people keep waiting', '']
  return <ol className="case">{([['Problem', problem], ['Fix', fix], ['Result', result]] as [string, Cell][]).map(([k, [a, b, tone]]) => <li key={k} className={tone}><span>{k}</span><motion.p key={a + b} initial={{ opacity: .2 }} animate={{ opacity: 1 }} transition={{ duration: .3 }}><b>{a}</b>{b}</motion.p></li>)}</ol>
}

function Checks({ rows }: { rows: ReturnType<typeof checks> }) {
  return <ul className="checks">{rows.map(c => <li key={c.id} className={c.ok ? '' : 'bad'}><Tick ok={c.ok} /><p><b>{c.label}</b><span>{c.detail}</span></p></li>)}</ul>
}

export function Opening({ room, now, send, go, left, live, openConditions, reset }: Props) {
  const inp = inputs(room, now), ph = phase(room, now)
  const allowed = edges(inp), plan = planOf(inp)
  const base = { ...inp, arrive: 540, fresh: true }
  const hit = smallestChange(base), rows = sweep(base)
  const evidence = checks(inp, inp.source)
  const [title, sub] = headline(ph, room, plan, inp.arrive, hit?.delta ?? null, hit?.plan.earlier ?? 0)
  const board = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null)
  const [phone, setPhone] = useState(false)
  const next = plan.route.find(h => !room.votes.includes(h.person))?.person
  const opId = `TT-0107-R${room.rev}`

  const sig = plan.slots.join(), lastSig = useRef(sig)
  useEffect(() => { // On narrow screens the schedule is above the control that changed it.
    if (lastSig.current !== sig && matchMedia('(max-width: 1120px)').matches) board.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    lastSig.current = sig
  }, [sig])
  const firstPhase = useRef(true)
  useEffect(() => { // Bring the step itself into view, so consent is always read before it is given.
    if (firstPhase.current) { firstPhase.current = false; return }
    if (['found', 'consent', 'denied', 'waiting', 'expired', 'unknown'].includes(ph) && matchMedia('(max-width: 1120px)').matches) head.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [ph])
  useEffect(() => { setPhone(false); if (document.activeElement === document.body) head.current?.focus({ preventScroll: true }) }, [ph])

  let h2 = '', body: ReactNode = null, actions: ReactNode = null
  const cta = (id: string, label: string, f: () => void) => <button id={id} className="primary" onClick={f}>{label}</button>
  const device = live ? <Pair partner="mobility" room={room} live={live} now={now} /> : <Dispatch room={room} send={send} left={left} brief />
  const failing = evidence.filter(c => !c.ok).length
  const holds = room.receipt ? [] : room.holds ?? [], mina = holds.find(h => h.who === 'Mina' && h.to === 0), alone = ph === 'short' && !!mina && evidence.every(c => c.ok)
  const sorted = (h: Hold) => send({ type: 'settle', who: h.who, to: h.to })
  const rescue = useRecovery(room, now, send, go, live, reset)
  switch (ph) {
    case 'blocked':
      h2 = failing === 1 ? 'One thing does not fit' : `${word(failing)} things do not fit`
      body = <><Checks rows={evidence} /><Allowed rows={allowed} /></>
      actions = cta('find', 'Find the smallest change', () => send({ type: 'find' })); break
    case 'found':
      if (hit) {
        h2 = 'The smallest useful request'
        body = <><p className="big"><strong>08:50</strong><span>{hit.delta} minutes earlier than the usual shuttle</span></p>
          <p>{hit.delta - 1} minutes would still miss check-in. More than {hit.delta} asks for more than we need. We tested one change only, an earlier arrival, from 0 to 30 minutes.</p>
          <ul className="moves">{hit.plan.gains.map(g => <li key={g.person}><b>{g.person}</b><span>{day(g.from)} to {day(g.to)}</span><em>{g.days} days</em></li>)}</ul>
          <p className="quiet">Possible only if the dispatcher agrees and every person says yes.</p></>
        actions = cta('review', 'Review the request', () => send({ type: 'review' }))
      } else {
        h2 = 'No arrival time is enough'; body = <><p>All 31 arrival times from 08:30 to 09:00 were tested. None lets anyone move, so there is no reason to contact the dispatcher.</p><Checks rows={evidence} /></>
        actions = cta('to-conditions', 'Open conditions', openConditions)
      } break
    case 'consent':
      h2 = 'Contact the mobility desk?'
      body = <><p>This would send one question to {live ? 'the mobility desk’s own site' : 'a simulated provider'}. It covers the request and any replies to it.</p>
        <Facts rows={[['Goes to', live ? `Mobility desk, ${new URL(live.partners.mobility.origin).host}` : 'Mobility desk, simulated'], ['Purpose', 'Ask for an earlier shuttle arrival'], ['Day', 'Thu, Jan 7, 2027'], ['Route', 'Zone A to Stop C'], ['Arrive by', `${rideRequest.arriveBy}, Toronto time`], ['Return from', rideRequest.returnFrom], ['Vehicle', 'Accessible'], ['Highest fare', 'CAD 0'], ['Reference', room.scenario]]} />
        <p className="never"><b>Never sent.</b> Names, medical details, other bookings or anyone’s answers.</p></>
      actions = <><button id="deny" onClick={() => send({ type: 'deny' })}>Don’t contact</button>{cta('allow', 'Allow contact', () => send({ type: 'allow' }))}</>; break
    case 'denied':
      h2 = 'Nothing was sent'
      body = <><p className="big"><strong>{room.contacts}</strong><span>provider contacts made</span></p><p>You said no, so the dispatcher never saw a question. You can review the request again whenever you like.</p></>
      actions = cta('review', 'Review the request again', () => send({ type: 'review' })); break
    case 'waiting': h2 = 'Waiting for the dispatcher'; body = <>{device}<p className="quiet">{live ? 'Reply 08:51 there first, then 08:50, and watch this schedule change.' : 'This partner is simulated, so you answer for it. Try 08:51 first and watch the schedule.'}</p></>; break
    case 'short': case 'unavailable':
      if (ph === 'short' && room.declines.includes('Mina') && evidence.every(c => c.ok)) {
        h2 = 'This opening ends here'; body = <><p>Mina said no, and that answer is final for this proposal. January 7 goes back to clinic staff to fill another way.</p></>
        actions = <button id="restart" onClick={reset}>Start over</button>; break
      }
      if (alone && mina!.what === 'date') {
        h2 = 'This opening ends here'; body = <p>January 7 does not work for Mina, and staff cannot overrule that. The date goes back to clinic staff to fill another way.</p>
        actions = <button id="restart" onClick={reset}>Start over</button>; break
      }
      if (alone) {
        h2 = `Check Mina’s ${mina!.what}`; body = <><p>Mina says the {mina!.what} for January 7 is not right. Nobody asked for details here, so call Mina first. January 14 stays booked meanwhile.</p><p className="quiet">In this demo, pressing the button stands in for that call. Mina is then asked again.</p></>
        actions = cta('settle-Mina', 'Mark as sorted', () => sorted(mina!)); break
      }
      if (ph === 'short' && rescue && evidence.find(c => c.id === 'ride')!.ok) { ({ h2, body, actions } = rescue); break }
      h2 = ph === 'unavailable' ? 'The dispatcher has no earlier ride' : failing && !evidence.find(c => c.id === 'ride')!.ok ? `${hhmm(inp.arrive)} does not make it` : 'Something else is in the way'
      body = <>{ph === 'short' && <Checks rows={evidence.filter(c => !c.ok)} />}{device}<p className="quiet">The dispatcher can still change the reply.</p></>; break
    case 'expired':
      h2 = 'Changes are blocked'; body = <><Checks rows={evidence} /><p>Any answers given on the old offer no longer count.</p></>
      actions = cta('review', 'Ask for a fresh offer', () => send({ type: 'review' })); break
    case 'voting': case 'ready':
      h2 = ph === 'ready' ? 'Final staff confirmation' : `Ask ${plan.earlier === 1 ? 'one person' : `${word(plan.earlier).toLowerCase()} people`} separately`
      body = <>
        {room.before && ph === 'voting' && <p className="flag info">{plan.gains.some(g => g.days > 7) ? (g => `${g.person} can now go straight to ${day(g.to)} and gains ${g.days} days.`)(plan.gains.find(g => g.days > 7)!) : 'The chain is shorter, and everyone left in it still gains.'}</p>}
        <ul className="moves votes">{plan.gains.map(g => { const yes = room.votes.includes(g.person); return (
          <li key={g.person}><b>{g.person}</b><span>{day(g.from)} to {day(g.to)}</span>
            <Chip tone={yes ? 'ok' : room.voided.includes(g.person) ? 'warn' : ''}>{yes ? 'Said yes' : room.voided.includes(g.person) ? 'Ask again' : 'Not asked'}</Chip>
            <button id={`open-${g.person}`} aria-label={`Open ${g.person}’s private view`} onClick={() => go('patient', g.person)}>Open</button></li>) })}
          {room.declines.map(d => <li key={d} className="stay"><b>{d}</b><span>Stays on {day(names.indexOf(d) + 1)}</span><Chip>Protected</Chip></li>)}</ul>
        {room.voided.some(v => plan.gains.some(g => g.person === v)) && <p className="flag">The proposal changed, so earlier answers were cleared.</p>}
        {room.backup?.state === 'used' && <p className="offer">Backup scanner, {cad(room.backup.feeCents)}, paid by the clinic. Reserved when staff confirm.</p>}
        <p className="offer">Offer Q7, version {room.seen!.revision}, arrives {room.seen!.arrive}. {left} <button id="toggle-phone" className="text" aria-expanded={phone} onClick={() => setPhone(v => !v)}>{phone ? 'Hide' : 'Show'} the partner’s reply</button></p>
        {phone && device}</>
      actions = ph === 'ready' ? cta('confirm', `Confirm ${plan.earlier} date ${plan.earlier === 1 ? 'change' : 'changes'}`, () => send({ type: 'confirm', id: opId, rev: room.rev, staff: true }))
        : cta('ask-next', `Open ${next}’s view`, () => go('patient', next as Person)); break
    case 'whatif':
      h2 = 'Testing, not proposing'; body = <><Checks rows={evidence} /><p>Clear the what-if arrival to go back to {room.seen ? 'the dispatcher’s offer' : 'the usual 09:00 shuttle'}.</p></>
      actions = cta('clear-whatif', 'Clear the what-if', () => send({ type: 'whatIf', arrive: null })); break
    case 'unknown':
      h2 = 'Outcome unknown'; body = <p>The clinic’s record may already hold this change. Reading the receipt is safe. Sending the change again is not.</p>
      actions = cta('lookup', 'Look up the receipt', () => send({ type: 'lookup' })); break
    case 'done': {
      const rc = room.receipt!
      h2 = 'Clinic receipt'
      body = <><div className="receipt"><Facts rows={[['Operation', rc.id], ['Revision', rc.rev], ['Recorded', `${clockLabel(rc.at)} Toronto`], ['Applied', `${room.writes} time`], ['Consent', `${rc.gains.length} of ${rc.gains.length} said yes to revision ${rc.rev}`]]} />
        </div>
        {!!room.bookings?.length && <><h3>Reserved with partners</h3><Bookings room={room} /></>}
        <p className="quiet">Synthetic clinic change. A partner can still cancel at its own desk, and staff are told at once. <button id="toggle-phone" className="text" aria-expanded={phone} onClick={() => setPhone(v => !v)}>{phone ? 'Hide' : 'Show'} the ride desk</button></p>
        {phone && device}
        <p className="links"><button id="again" className="text" onClick={() => send({ type: 'confirm', id: rc.id, rev: rc.rev, staff: true })}>Send the same confirmation again</button>
        <button id="lookup" className="text" onClick={() => send({ type: 'lookup' })}>Look up the receipt</button></p></>
      actions = cta('restart', 'Start over', reset); break
    }
    case 'disrupted': {
      const { who, what, b } = lostTitle(room)
      h2 = `Arrange ${who}’s ${what} again`
      body = <><Lost room={room} />
        {b.again ? <p className="flag info"><b>The desk has a new reply that fits.</b> Reserve it to complete {who}’s visit. Nobody else is affected.</p> : <p>Ask the desk for another answer, or arrange it another way and record that here.</p>}
        <Bookings room={room} />{b.partner === 'mobility' || !live ? device : <Pair partner={b.partner} room={room} live={live} now={now} />}
        <p className="quiet">Receipt {room.receipt!.id} is kept as it was. It records what was agreed, not what holds now.</p></>
      actions = <><button id="handled" onClick={() => send({ type: 'handled', partner: b.partner })}>Arranged another way</button>{b.again && cta('rebook', 'Reserve the new reply', () => send({ type: 'rebook', partner: b.partner }))}</>
    }
  }
  const cut = room.facts.interrupted, [label, tone, at] = alone && mina!.what !== 'date' ? ['Needs a check', 'warn', 3] as const : statusOf(room, now)
  const ride = evidence.find(c => c.id === 'ride')!
  return (
    <div className="split">
      <div className="work">
        <header className="head"><div><h1>{/[.?] /.test(title) ? title : title.replace(/\.$/, "")}</h1><p>{sub}</p></div><Chip tone={tone}>{label}</Chip></header>
        <p className="sr" role="status">{title} {sub}</p>
        {room.receipt && !room.unknown ? <Outcome room={room} /> : <Case ph={ph} room={room} plan={plan} arrive={inp.arrive} late={inp.arrive - CUTOFF} hit={hit} rideOnly={failing === 1 && inp.arrive > CUTOFF} />}
        <Section title="Who is booked when" note={boardNote(ph, room, plan, !!hit)}>
          <div ref={board}><Board plan={plan} maybe={['found', 'consent', 'waiting'].includes(ph) ? hit?.plan : null} done={!!room.receipt && !room.unknown} hypothetical={ph === 'whatif'} declined={room.declines} interrupted={cut} rideNote={ride.ok ? null : inp.fresh ? 'Ride is late' : 'Offer expired'} /></div>
        </Section>
        {!(room.receipt && !room.unknown) && <Section title="How early must the shuttle be?" note={room.step !== 'blocked' || inp.source !== 'usual' ? 'Taller means more people could move' : undefined}>
          <Arrivals arrive={inp.arrive} fresh={inp.fresh} source={inp.source} rows={rows} shown={room.step !== 'blocked' || inp.source !== 'usual'} /></Section>}
      </div>
      <Panel note={room.unknown ? 'Outcome unknown' : ph === 'consent' ? '' : room.receipt ? `${room.receipt.gains.length} bookings changed` : 'No bookings changed'} actions={actions}>
        <motion.div className="pin" key={ph + room.rev * Number(ph === 'voting' && !!room.before)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18, ease }}>
          {ph !== 'whatif' && <p className="stage"><span aria-hidden="true">{steps.map((s, i) => <i key={s} className={i < at ? 'past' : i === at ? 'now' : ''} />)}</span>{at < steps.length ? `Step ${at + 1} of ${steps.length}: ${steps[at]}` : 'All steps done'}</p>}
          <h2 ref={head} tabIndex={-1}>{h2}</h2>
          {cut && !room.receipt && <p className="flag"><b>Service interrupted.</b> {cut}’s {day(names.indexOf(cut) + 1)} booking lost a service. It is in the staff review queue and outside the optional chain.</p>}
          {!alone && holds.map(h => <p key={h.who + h.to} className="flag">{h.what === 'date' ? <><b>{h.who} cannot come on {day(h.to)}.</b> That date is out of the plan for {h.who}.</> : <><b>{h.who} asked for a check.</b> The {h.what} for {day(h.to)} is not right, so that date waits. <button id={`settle-${h.who}`} className="text" onClick={() => sorted(h)}>Mark as sorted</button></>}</p>)}
          {body}
        </motion.div>
        <Guide room={room} plan={plan} failing={evidence.filter(c => !c.ok).map(c => c.detail)} best={hit} />
      </Panel>
    </div>
  )
}

function Allowed({ rows }: { rows: number[][] }) {
  return <details><summary>Who may move, and to which dates</summary><ul className="moves">{names.map((n, i) => (
    <li key={n}><b>{n}</b><span>{rows[i].length ? rows[i].map(day).join(' or ') : 'No earlier date available now'}</span><em>booked {day(i + 1)}</em></li>))}</ul>
    <p className="quiet">Staff cleared these dates in advance. All four people are in the same priority group. Nobody is ever moved later.</p></details>
}

/** Rule-based answers from the current room. Deliberately not presented as AI. */
function Guide({ room, plan, failing, best }: { room: Room; plan: Plan; failing: string[]; best: ReturnType<typeof smallestChange> }) {
  const [q, setQ] = useState<number | null>(null)
  const qa: [string, string][] = [
    ['Why is January 7 still empty?', plan.slots[0] === 0 ? 'It is not. Mina can take it on the current facts.' : room.declines.includes('Mina') ? 'Mina is the only person cleared for it, and Mina is keeping January 14.' : failing.length ? `Mina is the only person cleared for it. In the way: ${failing.join('. ')}.` : 'Mina is the only person cleared for it, and is not available for the optional chain.'],
    ['Has anything been booked?', room.unknown ? 'We cannot tell until the receipt is read.' : room.receipt ? `Yes, in this simulation. ${room.receipt.gains.length} dates changed under ${room.receipt.id}.` : 'No. Every original booking is still in place. Proposed dates need each person’s yes and a staff confirmation.'],
    ['Is this a real problem?', 'Yes, in part. In a 2026 study of ten US health systems chosen for how well their automated waitlists fill, eight left out patients with linked appointments, such as a scan and a doctor’s visit. Ten chosen systems do not describe every clinic. The homepage links to the study.'],
    ['Did we create more capacity?', 'No. There is still one open date. It moves later in the calendar as people move earlier.'],
    ['What is the least we could ask for?', best ? `${best.delta} minutes on the shuttle. That is the smallest change among arrivals 0 to 30 minutes earlier. Other kinds of change were not tested.` : 'No earlier arrival within 30 minutes would help on the current facts.']
  ]
  return <details className="guide"><summary>Common questions</summary><p className="quiet">Fixed questions answered by this page’s rules. No AI model is running.</p>
    <div>{qa.map(([t], i) => <button key={t} aria-pressed={q === i} onClick={() => setQ(i)}>{t}</button>)}</div>
    {q !== null && <p className="reply" role="status">{qa[q][1]}</p>}</details>
}
