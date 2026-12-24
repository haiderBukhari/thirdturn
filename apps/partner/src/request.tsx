// The ride question and its three replies. The live desk and the clinic's offline stand-in show this same part.
import { motion } from 'motion/react'
import { useState } from 'react'
import { hhmm, toMin } from '@thirdturn/domain/fixture.ts'
import { Icon, ease } from '@thirdturn/ui/ui.tsx'
import './partner.css'

const NEEDED = 530, USUAL = 540
/** One mark per minute from 08:50 to 09:00. The label moves to the time that was offered. */
function Minutes({ arrive }: { arrive: number }) {
  const at = Math.min(1, Math.max(0, (arrive - NEEDED) / (USUAL - NEEDED))) * 100, late = arrive > NEEDED
  return (
    <div className={late ? 'ca-min late' : 'ca-min'} role="img" aria-label={`Needed at Stop C by 08:50. ${arrive === USUAL ? 'The shuttle arrives at 09:00 today' : `The reply says ${hhmm(arrive)}`}${late ? `, ${arrive - NEEDED} ${arrive - NEEDED === 1 ? 'minute' : 'minutes'} late.` : ', in time.'}`}>
      <div className="ca-pin"><motion.b initial={false} animate={{ left: `${at}%`, x: `-${at}%` }} transition={{ duration: .4, ease }}>{hhmm(arrive)}</motion.b></div>
      <div className="ca-ticks">{Array.from({ length: 11 }, (_, i) => <i key={i} className={i === 0 ? 'need' : i <= arrive - NEEDED ? 'over' : ''} />)}</div>
      <div className="ca-ends"><span><b>08:50</b> needed by</span><span><b>09:00</b> today</span></div>
    </div>
  )
}
/** After the clinic confirms, the reply is a promise. Taking it back needs a second, plain press. */
export function Reserved({ id, what, busy, withdraw }: { id: string; what: string; busy?: boolean; withdraw: () => void }) {
  const [sure, setSure] = useState(false)
  return <div className="ca-kept"><p role="status"><Icon name="check" /><span><b>Reserved for the clinic</b>{what}<small>{id}</small></span></p>
    {sure ? <div className="ca-sure"><p><b>Cancel this ride?</b> A visit was booked because of it. The clinic is told at once and has to find another way.</p>
      <button id="withdraw-yes" disabled={busy} onClick={withdraw}>Yes, cancel the ride</button><button id="withdraw-no" className="primary" onClick={() => setSure(false)}>Keep it reserved</button></div>
      : <button id="withdraw" onClick={() => setSure(true)}>I can no longer do this ride</button>}</div>
}
/** `secs` is how long the clinic can still use the current offer. `reply` gets minutes after midnight, or null for no earlier ride. */
export function Replies({ arrive, none, secs, busy, told = '', reply }: { arrive?: string; none: boolean; secs: number; busy?: boolean; told?: string; reply: (arrive: number | null) => void }) {
  const open = secs > 0 ? arrive : undefined
  const choice = (id: string, at: number | null, label: string, means: string) => {
    const on = at === null ? none : open === hhmm(at)
    return <button key={id} id={id} className={on ? 'ca-reply on' : 'ca-reply'} aria-pressed={on} disabled={busy} onClick={() => { if (!on) reply(at) }}>
      <b>{label}</b><span>{means}</span><em>{on && <><Icon name="check" size={15} />Sent</>}</em></button>
  }
  return <>
    <Minutes arrive={open ? toMin(open) : USUAL} />
    <div className="ca-replies" role="group" aria-label="Your reply">
      {choice('offer-531', 531, 'Offer 08:51', 'One minute after check-in closes')}
      {choice('offer-530', 530, 'Offer 08:50', 'Meets the deadline')}
      {choice('offer-none', null, 'No earlier ride', 'Shuttle stays at 09:00')}
    </div>
    <div className="ca-state">
      <p role="status">{open ? <><b>The clinic has your offer: {open}.</b> You can still change it.{told}</> : none ? <><b>The clinic has your reply: no earlier ride.</b> You can still change it.{told}</>
        : arrive ? <><b>That offer has expired.</b> Choose a reply again to renew it.</> : 'Choose one reply. An offer is not a booking.'}</p>
      {open && <div className="ca-left"><span className="ca-count" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < Math.ceil(secs / 60) ? 'on' : ''} />)}</span><span>Offer open for {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span></div>}
    </div>
  </>
}
