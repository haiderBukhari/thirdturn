import { motion } from 'motion/react'
import { useState } from 'react'
import { days, edgesFor, names, type Person } from '@thirdturn/domain/kit.ts'
import { CUTOFF, people } from '@thirdturn/domain/fixture.ts'
import { allAgreed, currentPlan, votable, type Room } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Head, Icon, Panel, Section, day, ease, type Tone } from '@thirdturn/ui/ui.tsx'
import type { Go } from '../App.tsx'
import './care.css'

const needs: Record<Person, string> = { Mina: 'Accessible ride', Bilal: 'Nothing extra', Jo: 'Interpreter', Noor: 'Caregiver' }
const see = ['Each person’s booked, cleared and proposed dates', 'The support they need on the day', 'Their answer: yes, no, or not answered yet', 'That a date does not work, or that travel or support needs a check']
const never = ['Why someone said no. Nobody asks, so it is never stored', 'Anything typed by a patient. Their page has fixed choices and no text box', 'Medical details. This demo holds none']

export function People({ room, now, go }: { room: Room; now: number; go: Go }) {
  const plan = currentPlan(room, now), open = votable(room, now), done = !!room.receipt && !room.unknown
  /** Dates staff cleared in advance, before rides, services or anyone's answer are considered. */
  const cleared = Object.fromEntries(edgesFor({ arrive: CUTOFF, eligible: room.facts.clearance }).map((d, i) => [names[i], d])) as Record<Person, number[]>
  const next = open ? plan.route.find(h => !room.votes.includes(h.person))?.person : undefined
  const [picked, setPicked] = useState<Person | null>(null), who = picked ?? next ?? 'Mina'
  const hold = (n: Person) => room.receipt ? undefined : room.holds?.findLast(h => h.who === n)
  const answer = (n: Person): [string, Tone] => room.unknown ? ['Outcome unknown', 'warn'] : room.receipt?.gains.some(g => g.person === n) ? ['Confirmed', 'ok']
    : room.facts.interrupted === n ? ['With staff', 'warn'] : room.declines.includes(n) ? ['Said no', ''] : room.votes.includes(n) ? ['Said yes', 'ok']
    : hold(n) && !plan.gains.some(g => g.person === n) ? hold(n)!.what === 'date' ? ['Not that date', ''] : ['Needs a check', 'warn']
    : open && plan.gains.some(g => g.person === n) ? (room.voided.includes(n) ? ['Ask again', 'warn'] : ['Not answered', 'accent']) : ['No question', '']
  const gain = plan.gains.find(g => g.person === who), [a, tone] = answer(who), own = names.indexOf(who) + 1, asked = plan.gains.length
  const status = room.unknown ? 'The last confirmation got no reply. Look up the receipt on the opening first.' : done ? 'These date changes are confirmed in this simulation.'
    : allAgreed(room, now) ? 'Everyone affected said yes. Staff can confirm on the opening.' : open ? `${room.votes.length} of ${asked} answered yes. Open the next person’s own page to answer as them.`
    : 'Nobody has a question to answer yet. The ride for January 7 comes first.'
  const line = room.facts.interrupted === who ? `${who}’s own booking lost a service, so staff are handling it separately.` : room.declines.includes(who) ? `${who} said no and keeps ${day(own)}. That answer is final, and nobody asks why.`
    : gain ? `${done ? 'Moved' : 'Could move'} from ${day(gain.from)} to ${day(gain.to)}, ${gain.days} days sooner.`    : hold(who) ? hold(who)!.what === 'date' ? `${who} cannot come on ${day(hold(who)!.to)} and keeps ${day(own)}.` : `${who} asked staff to check the ${hold(who)!.what} for ${day(hold(who)!.to)}. ${day(own)} stays booked meanwhile.`
    : `Stays on ${day(own)}. No earlier date is proposed right now.`
  return (
    <div className="split ca-page">
      <div className="work">
        <Head title="People on this chain" sub="Who could come sooner, which dates staff cleared for them, and what each person answered." />
        <Section title="Booked, cleared and proposed dates" note="One mark is one day">
          <p role="status">{status}</p>
          <div className="ca-people">
            <div className="ca-row ca-head" aria-hidden="true"><span>Person</span><span className="ca-cal">{days.map((d, i) => <b key={d}>{day(i)}</b>)}</span><span>Answer</span></div>
            <ul>{names.map((n, k) => {
              const home = k + 1, g = plan.gains.find(x => x.person === n), [t, c] = answer(n), can = room.declines.includes(n) ? [] : cleared[n].filter(d => d !== g?.to)
              return <li key={n}><button id={`row-${n}`} className="ca-row" aria-pressed={n === who} onClick={() => setPicked(n)}>
                <span className="ca-name"><b>{n}</b><small>{needs[n]}</small></span>
                <span className="sr">. Booked {day(home)}. Cleared for {cleared[n].length ? cleared[n].map(day).join(' or ') : 'no earlier date'}. {g ? `${done ? 'Moved to' : 'Proposed'} ${day(g.to)}, ${g.days} days sooner.` : 'No date proposed.'} Answer: </span>
                <span className="ca-cal" aria-hidden="true">
                  <i className="ca-days" />
                  {g && <motion.i key={g.to} className="ca-days gained" style={{ left: `${g.to * 20}%`, width: `${(home - g.to) * 20}%`, backgroundSize: `calc(100%/${g.days}) 100%` }} initial={{ clipPath: 'inset(0 0 0 100%)' }} animate={{ clipPath: 'inset(0 0 0 0%)' }} transition={{ duration: .4, ease }} />}
                  {can.map(d => <em key={d} className="can" style={{ gridColumn: d + 1 }}>Cleared</em>)}
                  {g && <em className="new" style={{ gridColumn: g.to + 1 }}>{done ? 'Booked' : 'Proposed'}</em>}
                  <em className={g && done ? 'was' : 'own'} style={{ gridColumn: home + 1 }}>{g && done ? 'Before' : 'Booked'}</em>
                </span>
                <span className="ca-said"><Chip tone={c}>{c === 'ok' && <Icon name="check" size={13} />}{t}</Chip></span></button></li>
            })}</ul>
          </div>
        </Section>
        <Section title="What staff can and cannot see"><div className="ca-two">
          <div><h3>Staff see</h3><ul className="ca-list yes">{see.map(t => <li key={t}><Icon name="check" />{t}</li>)}</ul></div>
          <div><h3>Staff never see</h3><ul className="ca-list">{never.map(t => <li key={t}><Icon name="x" />{t}</li>)}</ul></div></div>
          <p className="quiet">Patients see even less: only their own two dates, never another name or a count.</p></Section>
      </div>
      <Panel actions={<><button id="open-private" className={next ? 'primary' : ''} onClick={() => go('patient', who)}>Open {who}’s view</button>{!next && <button id="to-opening" className="primary" onClick={() => go('openings')}>Go to the opening</button>}</>}>
        <h2>{who}</h2><p>{line}</p>
        <Facts rows={[['Booked', day(own)], ['Cleared for', cleared[who].length ? cleared[who].map(day).join(' or ') : 'No earlier date'], [done ? 'Moved to' : 'Proposed', gain ? day(gain.to) : 'No change'], ['Needs', needs[who]],
          ['Travel', !gain ? 'As already arranged' : who === 'Mina' ? people.Mina.travel : 'Stays the same'], ['Support', gain && people[who].support !== 'None needed' ? people[who].support : gain ? 'Nothing extra' : 'As already arranged'], ['Answer', <Chip key="a" tone={tone}>{a}</Chip>]]} />
        <p className="quiet">{who}’s own page shows their two dates, two equal answers and a way to correct a detail. Nothing about anyone else.</p>
      </Panel>
    </div>
  )
}
