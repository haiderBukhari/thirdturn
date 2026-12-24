import type { ReactNode } from 'react'
import { useState } from 'react'
import { clockLabel, rideRequest } from '@thirdturn/domain/fixture.ts'
import { partnerName, type Entry, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Head, Icon, Panel, Section, Tick, type Tone } from '@thirdturn/ui/ui.tsx'
import type { Go, Send } from '../App.tsx'
import type { Live } from '../desk.ts'
import { Bookings } from './Recovery.tsx'
import { Pair } from './Pair.tsx'
import './care.css'

export const partners = Object.keys(partnerName) as Partner[]
export const about: Record<Partner, { knows: string; asks: string }> = {
  mobility: { knows: 'When a shuttle can arrive', asks: 'Can the shuttle arrive by 08:50 on January 7?' },
  imaging: { knows: 'When the scanner is free', asks: 'Is the 09:00 scanner free on January 7?' },
  language: { knows: 'When an interpreter is free', asks: 'Is an interpreter free on January 14 and 21?' }
}
const time = (e: Entry) => clockLabel(e.at).slice(0, 5)
const facts = (p: Partner, e: Entry) => {
  const no = ['14', '21'].filter(d => e.reason.includes(`No interpreter on January ${d}`))
  return p === 'imaging' ? e.bad ? 'Scanner not free' : 'Scanner free' : !no.length ? 'Free on both dates' : no.length === 2 ? 'Not free on either date' : `Not free on January ${no[0]}`
}
/** What happened with one partner, read back from the room's own log. */
function history(room: Room, p: Partner) {
  const mine = room.log.filter(e => p === 'mobility' ? /^(Sent one ride request|Declined provider contact|Read offer|Read the reply|Read Mobility|Mobility desk cancelled|Reserved Mobility|No earlier ride|Offer Q7 expired|Contacted Mobility|Declined contact with Mobility)/.test(e.what) : e.what.includes(partnerName[p]))
  const asked = mine.filter(e => /^(Sent|Contacted|Declined)/.test(e.what)).at(-1), refused = !!asked && asked.what.startsWith('Declined')
  const back = mine.filter(e => !/^(Sent|Contacted|Declined)/.test(e.what)).map(e => {
    const late = e.reason.match(/^(\d+) minutes? after/), offer = e.what.startsWith('Read offer'), gone = e.what.endsWith('expired'), none = e.what.includes('earlier ride')
    return { e, ok: !e.bad, what: offer ? late ? `Ride offer for 08:${50 + Number(late[1])}` : room.seen && e.what.includes(`version ${room.seen.revision},`) ? `Ride offer for ${room.seen.arrive}` : 'Ride offer, in time' : gone ? 'The offer ran out' : none ? 'No earlier ride' : facts(p, e),
      detail: late ? `${late[1]} minute${late[1] === '1' ? '' : 's'} after check-in closes` : offer ? 'Meets the 08:50 deadline' : gone ? 'It can no longer be used' : none ? 'The shuttle stays at 09:00' : 'Checked at the partner’s own record' }
  })
  return { asked, refused, back, by: asked?.source === 'Assistant' }
}
type Cell = [name: string, text: string, tone: Tone, more?: string]
/** One line per desk: what it knows, whether staff said yes, what was sent, what came back. */
export function Desks({ room, id, pick, simulated }: { room: Room; id: Partner; pick: (p: Partner) => void; simulated?: boolean }) {
  return <div className="ca-people ca-partners">
    <div className="ca-row ca-head" aria-hidden="true"><span>Desk</span><span>Staff permission</span><span>Sent</span><span>Came back</span></div>
    <ul>{partners.map(p => {
      const h = history(room, p), last = h.back.at(-1), yes = !!h.asked && !h.refused
      const cells: Cell[] = simulated && p !== 'mobility' ? [['Staff permission', 'Not needed here', ''], ['Sent', 'Nothing', ''], ['Came back', 'Fixed demo answer', '']] : [
        !h.asked ? ['Staff permission', 'Not asked yet', ''] : h.refused ? ['Staff permission', 'Refused', 'warn', `at ${time(h.asked)}`] : ['Staff permission', 'Allowed', 'ok', `at ${time(h.asked)}`],
        yes ? ['Sent', 'One question', 'ok'] : ['Sent', 'Nothing', ''],
        yes && last && last.e.n > h.asked!.n ? ['Came back', last.what, last.ok ? 'ok' : 'warn', `at ${time(last.e)}`] : yes ? h.by ? ['Came back', 'Shown in the assistant', ''] : ['Came back', 'Waiting for a reply', 'accent'] : ['Came back', 'Nothing yet', '']]
      return <li key={p}><button id={`desk-${p}`} className="ca-row" aria-pressed={p === id} onClick={() => pick(p)}>
        <span className="ca-name"><b>{partnerName[p]}</b><small>{about[p].knows}</small></span>
        {cells.map(([k, t, tone, more]) => <span key={k} className={`ca-cell ${tone}`}><small>{k}</small><span>{tone === 'ok' && <Icon name="check" size={14} />}{tone === 'warn' && <Icon name="x" size={14} />}<span>{t}{more && <em>{more}</em>}</span></span></span>)}</button></li>
    })}</ul></div>
}
/** The exact fields of the one message a partner gets, beside what is never in it. */
export function Leaves({ room, id }: { room: Room; id: Partner }) {
  const { asked, refused } = history(room, id), sent = !!asked && !refused
  const message = id === 'mobility' ? { ...rideRequest, scenario: room.scenario } : { scenario: room.scenario, wants: 'availability' }
  const rows: [string, ReactNode][] = id === 'mobility' ? [['Route', 'Zone A to Stop C'], ['Day', 'Thursday, January 7, 2027'], ['Arrive by', '08:50, Toronto time'], ['Return', `From ${rideRequest.returnFrom}`], ['Vehicle', 'Accessible'], ['Highest fare', 'CAD 0'], ['Reference', room.scenario]]
    : [['Asks for', 'Availability only'], ['Reference', room.scenario]]
  return <Section title="What leaves the clinic" note={sent ? `Sent at ${time(asked)}` : 'Not sent'}>
    <p className="ca-quote">{about[id].asks}</p>
    <div className="ca-two">
      <div><h3>{sent ? 'This was sent' : 'This would be sent'}</h3><Facts rows={rows} /></div>
      <div><h3>This never leaves</h3><ul className="ca-list">{['Names', 'Medical details', 'Other bookings', 'Anyone’s answers'].map(t => <li key={t}><Icon name="x" />{t}</li>)}</ul></div></div>
    <details><summary>Show the exact message</summary><pre className="ca-pre">{JSON.stringify(message, null, 2)}</pre></details>
  </Section>
}
export function CameBack({ room, id }: { room: Room; id: Partner }) {
  const { back } = history(room, id)
  return <Section title="What came back" note={id === 'mobility' ? 'An offer is not reserved until staff confirm' : undefined}>{back.length ? <ul className="ca-back">{back.slice().reverse().map(({ e, what, detail, ok }) =>
    <li key={e.n}><span>{time(e)}</span><Tick ok={ok} label={ok ? 'Helps' : 'Does not help'} /><p><b>{what}</b>{detail}</p></li>)}</ul> : <p className="empty">No reply yet.</p>}</Section>
}
/** Three real, separate sites. The clinic holds only what it was allowed to read, with the version it read. */
export function LivePartners({ room, now, send, go, live }: { room: Room; now: number; send: Send; go: Go; live: Live }) {
  const [id, setId] = useState<Partner>('mobility')
  const site = live.partners[id], asked = room.asked[id], done = !!room.receipt, name = `the ${partnerName[id].toLowerCase()}${id === 'mobility' ? '' : ' desk'}`
  const allowed = asked !== undefined && (id !== 'mobility' || room.step === 'contacted'), { refused } = history(room, id)
  const back = <button id="back-desk" onClick={() => go('openings')}>Back to the opening</button>
  return (
    <div className="split ca-page">
      <div className="work">
        <Head title="Partners" sub="Three outside desks know things the clinic does not. The clinic asks one question at a time, only after staff say yes." />
        <Section title="Three desks" note={<Chip tone="accent">Real separate websites</Chip>}><Desks room={room} id={id} pick={setId} /></Section>
        <Leaves room={room} id={id} />
        <CameBack room={room} id={id} />
      </div>
      <Panel note={allowed || done ? `${room.contacts} partner ${room.contacts === 1 ? 'contact' : 'contacts'} made` : ''} actions={allowed || done ? back
        : id === 'mobility' ? <>{back}<button id="review-ride" className="primary" onClick={() => { send({ type: 'review' }); go('openings') }}>Review the request</button></>
        : <><button id={`deny-${id}`} onClick={() => send({ type: 'askPartner', partner: id, allow: false })}>Don’t contact</button><button id={`allow-${id}`} className="primary" onClick={() => { send({ type: 'askPartner', partner: id, allow: true }); void live.check(id, 0, true) }}>Allow contact</button></>}>
        {done && room.bookings?.length ? <><h2>What partners hold for the clinic</h2><Bookings room={room} /><p>{room.bookings.some(b => b.state === 'lost') ? 'Something was cancelled. Staff decide what to do on the opening.' : 'Each desk can still cancel on its own site. The clinic is told at once.'}</p>{room.bookings.some(b => b.partner === id) && <Pair key={id} partner={id} room={room} live={live} now={now} />}</>
          : allowed ? <><h2>{asked ? 'The desk has replied' : `Now reply at ${name}`}</h2><p>{asked ? 'The reply can still change there. This page follows it.' : 'You allowed this contact. Open the desk’s own site and answer there.'}</p><Pair key={id} partner={id} room={room} live={live} now={now} /></>
          : done ? <><h2>This opening is confirmed</h2><p>No more partners are contacted for it. Reset the demo to start again.</p></>
          : <><h2>{refused ? 'Nothing was sent' : `Contact ${name}?`}</h2><p>{refused ? 'You said no, so this desk never saw a question. You can still change that.' : id === 'mobility' ? 'You review the ride request on the opening, next to the schedule it affects. Nothing is sent before you allow it.' : 'This sends one question to its website. Your yes covers the reply too.'}</p>
            <Facts rows={[['Asks', about[id].asks], ['Goes to', new URL(site.origin).host], ['Sends', id === 'mobility' ? 'Route, day, times and a reference' : 'A reference and the word “availability”']]} />
            {id !== 'mobility' && <p className="ca-listen"><button id="back-desk" className="text" onClick={() => go('openings')}>Back to the opening</button></p>}</>}
        <details><summary>How its agent is limited</summary><Facts rows={[['Network', <a key="n" href={`${site.origin}/agent-manifest.json`} target="_blank" rel="noreferrer">{site.network.replace(/^https?:\/\//, '')}</a>], ['Tool', site.tool], ['Can read', 'Its own current record'], ['Can change', 'Nothing']]} /></details>
      </Panel>
    </div>
  )
}
