import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { names, type Person } from '@thirdturn/domain/kit.ts'
import type { PatientCase } from '@thirdturn/domain/patient.ts'
import type { Topic } from '@thirdturn/domain/schedule.ts'
import { Facts, Icon, Mark, day, ease } from '@thirdturn/ui/ui.tsx'
import './care.css'

/** Demo-only controls for the person presenting. A patient who opens their own link never gets these. */
export interface Presenter { setWho: (p: Person) => void; back: () => void; next?: Person }

const long = (i: number) => day(i).replace('Jan', 'January').replace('Feb', 'February')
const Visit = ({ label, date, sub, kind = '' }: { label: string; date: number; sub: string; kind?: '' | 'new' | 'old' }) =>
  <article className={`ca-visit ${kind}`}><span>{label}</span><b><small>Thursday</small>{long(date)}</b><p>{sub}</p></article>

/** The patient's own page. Kept apart from the clinic app: no sidebar, no other names, no staff words. */
export function Patient({ c, now, decide, correct, presenter }: { c: PatientCase; now: number; decide: (d: 'accept' | 'decline') => void; correct: (what: Topic) => void; presenter?: Presenter }) {
  const { who, own, offer, booked, said, kept, cut, fixed, alert } = c, waiting = !!offer && said, to = (offer ?? booked)?.to
  const mins = c.expiresAt ? Math.ceil((Date.parse(c.expiresAt) - now) / 60_000) : 0
  const state = booked ? `booked${alert ?? ''}` : cut ? 'cut' : waiting ? 'waiting' : offer ? 'offer' : kept ? 'kept' : fixed ? `fixed${fixed.to}` : 'none'
  const title = booked ? `You are booked for ${long(booked.to)}.` : cut ? 'The clinic needs to talk to you.'
    : offer && !said ? `Would you like to come on ${long(offer.to)}?` : offer ? `Thank you. You said yes to ${long(offer.to)}.` : `Your visit is on ${long(own)}.`
  const lead = booked && alert ? `Your date has not changed. The ${alert} for it was cancelled by the service that provides it, and clinic staff are arranging another one. Please wait to hear from them before you travel.`
    : booked ? `This replaces your visit on ${long(own)}. There is nothing more to do.`
    : cut ? `A service for your ${long(own)} visit was interrupted. Staff are reviewing it and will contact you. You do not need to do anything here.`
    : offer && !said ? `That is ${offer.days} days sooner. ${long(own)} stays yours unless you say yes and the clinic confirms.`
    : offer ? `You are still booked for ${long(own)} until the clinic confirms the change.`
    : c.unknown ? 'The clinic is checking its record. Please keep this date unless the clinic tells you otherwise.'
    : kept ? 'You kept your date, and it is safe. You will not be asked about this opening again.'
    : fixed ? fixed.what === 'date' ? `Thank you for telling us. ${long(fixed.to)} will not be offered to you again, and your visit is safe.` : `Thank you for telling us. The clinic will check the ${fixed.what} for ${long(fixed.to)} before it offers that date again. Your visit is safe.`
    : 'Nothing needs an answer from you.'
  // After an answer the page says something new, so reading starts at the top again.
  const head = useRef<HTMLHeadingElement>(null), last = useRef(state)
  useEffect(() => { if (last.current === state) return; last.current = state; scrollTo(0, 0); if (document.activeElement === document.body) head.current?.focus({ preventScroll: true }) }, [state])
  const usual = 'Scan and specialist, same day'
  return (
    <div className="surface ca-patient">
      {presenter && <div className="demobar"><button id="back-desk" onClick={presenter.back}><Icon name="back" />Back to the clinic</button>
        <div role="group" aria-label="Demo control, choose a patient view"><span>Demo: viewing as</span>{names.map(n => <button key={n} id={`as-${n}`} aria-pressed={n === who} onClick={() => presenter.setWho(n)}>{n}</button>)}</div></div>}
      <main className="portal" aria-label={`Private view for ${who}`}>
        <motion.div key={who + state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2, ease }}>
          <p className="from"><Mark />Demo clinic<span>For {who} only</span></p>
          {c.again && <p className="flag"><b>Something changed after you answered.</b> Your earlier answer no longer counts, so please look again.</p>}
          {fixed && offer && <p className="flag info"><b>Thank you, {long(fixed.to)} is off the list.</b> This is a different date.</p>}
          {booked && alert && <p id="patient-alert" className="flag"><b>The clinic is arranging your {alert} again.</b> You do not need to do anything now.</p>}
          {((booked && !alert) || waiting) && <span className="bigtick"><Icon name="check" size={22} /></span>}
          <h1 id="patient-title" ref={head} tabIndex={-1}>{title}</h1>
          <p className="lead" role="status">{lead}</p>
          {to !== undefined ? <div className="ca-swap">
            <Visit kind="new" label={booked ? 'Booked in this simulation' : 'Offer, not booked'} date={to} sub={who === 'Mina' ? 'Scan 09:00, specialist 11:00' : 'Scan and specialist'} />
            <Visit kind={booked ? 'old' : ''} label={booked ? 'Previous visit' : 'Your booked visit'} date={own} sub="Scan and specialist" />
            <div className="ca-gap"><span aria-hidden="true">{Array.from({ length: 7 * (own - to) + 1 }, (_, i) => <i key={i} />)}</span><b>{7 * (own - to)} days sooner</b></div>
          </div> : <Visit label={cut ? 'Under staff review' : 'Your booked visit'} date={own} sub={usual} />}
          {waiting && <ol className="ca-wait"><li className="done"><Icon name="check" size={18} /><span>You answered yes</span></li><li><i aria-hidden="true" /><span>The clinic confirms the change. You will see it here.</span></li></ol>}
          {to !== undefined && <section className="ca-same" aria-labelledby="ca-same"><h2 id="ca-same">What this means for you</h2>
            <Facts rows={[['Travel', alert === 'ride' ? 'Being arranged again by staff' : c.travel.replace(/^Your travel stays/, 'Stays')], ['Support', c.support === 'None needed' ? 'Nothing extra needed' : c.support], ['Cost', 'No added cost']]} /></section>}
          {offer && <div className="ca-answer">
            {!said && <button id="accept" onClick={() => decide('accept')}><b>Accept {long(offer.to)}</b><span>Booked only after the clinic confirms</span></button>}
            <button id="decline" onClick={() => decide('decline')}><b>{said ? `Change my mind, keep ${long(own)}` : `Keep my visit on ${long(own)}`}</b><span>You will not be asked again</span></button>
            {!said && <p>Either answer is fine. You do not need to give a reason. {mins > 0 && `The offer is open for about ${mins} more ${mins === 1 ? 'minute' : 'minutes'}. If it ends, ${long(own)} is still yours.`}</p>}</div>}
          {offer && <details id="correct" className="ca-correct"><summary>Something here is not right</summary>
            <p>Choose one. The clinic sees only the line you choose. {long(own)} stays yours.</p>
            <button id="fix-date" onClick={() => correct('date')}><b>I cannot come on {long(offer.to)}</b><span>This date will not be offered to you again. Another one might be</span></button>
            <button id="fix-travel" onClick={() => correct('travel')}><b>My travel is wrong</b><span>The clinic checks it before asking you again</span></button>
            {c.support !== 'None needed' && <button id="fix-support" onClick={() => correct('support')}><b>My support is wrong</b><span>The clinic checks it before asking you again</span></button>}</details>}
        </motion.div>
      </main>
      {presenter && (said || kept || booked || (fixed && !offer)) && <div className="demonext"><span>Demo</span>{presenter.next && <button id="next-person" className="primary" onClick={() => presenter.setWho(presenter.next!)}>Open {presenter.next}’s view</button>}<button id="next-desk" className={presenter.next ? '' : 'primary'} onClick={presenter.back}>Return to the clinic</button></div>}
    </div>
  )
}
