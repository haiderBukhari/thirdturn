import { useState } from 'react'
import { names } from '@thirdturn/domain/kit.ts'
import { cad } from '@thirdturn/domain/fixture.ts'
import { affected, partnerName, recovery, type Booking, type Option, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Section, day, list } from '@thirdturn/ui/ui.tsx'
import type { Live } from '../desk.ts'
import type { Go, Send } from '../App.tsx'
import './recovery.css'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`, people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
/** The scanner went offline before anything was booked. Staff compare the ways out; the numbers come from the same solver as the plan. */
export function useRecovery(room: Room, now: number, send: Send, go: Go, live: Live | null, close: () => void) {
  const [pick, setPick] = useState<Option['id']>('backup'), [asking, setAsking] = useState(false)
  const options = recovery(room, now), b = room.backup
  if (!options) return null
  const best = options[0], waits = ['Mina', ...names.filter(n => n !== 'Mina' && !room.declines.includes(n) && best.people > 1)], canAsk = !live || room.asked.imaging !== undefined
  if (asking && !b) return {
    h2: 'Ask imaging about its backup scanner?',
    body: <><p>This sends one more question to {live ? 'the imaging desk’s own site' : 'a simulated imaging desk'}. Nothing is reserved by asking.</p>
      <Facts rows={[['Goes to', live ? new URL(live.partners.imaging.origin).host : 'Imaging, simulated'], ['Purpose', 'Is the backup scanner free?'], ['Day', 'Thu, Jan 7, 2027, at 09:00'], ['Reference', room.scenario]]} />
      <p className="never"><b>Never sent.</b> Patient names, medical information or anyone’s answers.</p></>,
    actions: <><button id="deny-backup" onClick={() => { setAsking(false); send({ type: 'askBackup', allow: false }) }}>Don’t contact</button><button id="allow-backup" className="primary" onClick={() => { setAsking(false); send({ type: 'askBackup', allow: true }) }}>Allow contact</button></>
  }
  const row: Record<Option['id'], [string, string]> = {
    backup: ['Use the backup scanner', b?.state === 'none' ? 'Imaging says it is not free either' : b ? `Free at 09:00. The clinic pays ${cad(best.feeCents)}` : `If imaging agrees. The clinic pays ${cad(best.feeCents)}`],
    ride: ['Ask for another ride time', 'All 31 arrival times tested. None helps without a scanner'], keep: ['Keep every booking', 'Nobody moves. January 7 goes back to staff'] }
  return {
    h2: 'The January 7 scanner is offline',
    body: <><p>The proposal is paused and earlier answers no longer count. Every booked visit is safe.</p>
      <p className="rc-waits"><b>Waiting on this scanner</b>{waits.map((n, i) => <span key={n}>{i ? <i aria-hidden="true">→</i> : null}{n}</span>)}</p>
      <div className="rc-options" role="radiogroup" aria-label="Ways to recover">{options.map(o => { const off = o.id === 'ride' ? !o.people : o.id === 'backup' && b?.state === 'none'; return (
        <button key={o.id} id={`plan-${o.id}`} type="button" role="radio" aria-checked={pick === o.id && !off} disabled={off} onClick={() => setPick(o.id)}><b>{row[o.id][0]}</b><em>{o.people && !off ? `${people(o.people)}, ${days(o.days)}` : 'Nobody earlier'}</em><span>{row[o.id][1]}</span></button>) })}</div>
      <p className="quiet">Worked out by the scheduling code for the ride and answers held now. Anyone who moves is asked again.</p></>,
    actions: pick === 'keep' || b?.state === 'none' ? <button id="keep-all" className="primary" onClick={close}>Keep every booking</button>
      : b ? <button id="use-backup" className="primary" onClick={() => send({ type: 'useBackup' })}>Use the backup scanner</button>
      : canAsk ? <button id="ask-backup" className="primary" onClick={() => setAsking(true)}>Ask about the backup</button>
      : <button id="ask-imaging" className="primary" onClick={() => go('partners')}>Ask imaging first</button>
  }
}

const thing: Record<Partner, string> = { mobility: 'ride', imaging: 'scan', language: 'interpreter' }
const state: Record<Booking['state'], [string, 'ok' | 'warn' | '']> = { reserved: ['Reserved', 'ok'], lost: ['Cancelled by partner', 'warn'], handled: ['Staff arranged it', ''] }
/** What partners hold for the clinic now. Kept apart from the receipt, which is history. */
export const Bookings = ({ room }: { room: Room }) => <ul className="rc-held">{room.bookings?.map(b => <li key={b.partner} id={`held-${b.partner}`}><p><b>{b.what}</b><span>{partnerName[b.partner]}, {b.id}</span></p><Chip tone={state[b.state][1]}>{state[b.state][0]}</Chip></li>)}</ul>
/** Something a confirmed visit relies on is gone. The date stands and a person has to act. */
export function Lost({ room }: { room: Room }) {
  const lost = room.bookings!.filter(b => b.state === 'lost')
  return <>{lost.map(b => <p key={b.partner} className="flag"><b>{affected(b.partner)}’s {thing[b.partner]} is no longer reserved.</b> {partnerName[b.partner]} cancelled {b.id} after staff confirmed. {affected(b.partner)}’s date has not changed, and {affected(b.partner)} has been told the clinic is on it.</p>)}</>
}
export const lostTitle = (room: Room) => { const b = room.bookings!.find(x => x.state === 'lost')!; return { who: affected(b.partner), what: thing[b.partner], b } }

/** The result in one table: who moved, from where, to where, and who was left alone. */
export function Outcome({ room }: { room: Room }) {
  const gains = room.receipt!.gains
  return <Section title="What changed" note={`Confirmed once, ${room.receipt!.id}`}><table className="rc-table"><thead><tr><th scope="col">Person</th><th scope="col">Original</th><th scope="col">Confirmed</th><th scope="col">Gained</th></tr></thead>
    <tbody>{names.map((n, i) => { const g = gains.find(x => x.person === n); return <tr key={n} className={g ? '' : 'same'}><th scope="row">{n}</th><td>{day(i + 1)}</td><td>{g ? <b>{day(g.to)}</b> : day(i + 1)}</td><td>{g ? days(g.days) : 'Protected'}</td></tr> })}</tbody></table>
    <p className="quiet">{list(gains.map(g => g.person))} each said yes to this exact date. {names.filter(n => !gains.some(g => g.person === n)).map(n => `${n} was not moved.`).join(' ')}</p></Section>
}
