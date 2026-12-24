import { useState } from 'react'
import { hhmm } from '@thirdturn/domain/fixture.ts'
import { partnerName, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Head, Panel, Section, Tick } from '@thirdturn/ui/ui.tsx'
import type { Live } from '../desk.ts'
import { Dispatch } from './Dispatch.tsx'
import { CameBack, Desks, Leaves, LivePartners } from './LivePartners.tsx'
import type { Go, Send } from '../App.tsx'
import './care.css'

interface Props { room: Room; now: number; send: Send; go: Go; left: string; live: Live | null }
export const Partners = (p: Props) => p.live ? <LivePartners {...p} live={p.live} /> : <DemoPartners {...p} />
/** The offline file. Every desk is played by this page, and it says so. */
function DemoPartners({ room, send, go, left }: Props) {
  const [id, setId] = useState<Partner>('mobility')
  const f = room.facts, ride = id === 'mobility', asked = room.step === 'contacted', done = !!room.receipt, denied = room.step === 'denied'
  const facts: [string, string, boolean][] = id === 'imaging' ? [['Thursday, January 7', '09:00, 20 minutes', f.scanner7]] : [['Thursday, January 14', '08:45 to 12:15, Urdu', f.interpreter14], ['Thursday, January 21', '08:45 to 12:15, Urdu', f.interpreter21]]
  return (
    <div className="split ca-page">
      <div className="work">
        <Head title="Partners" sub="Three outside desks know things the clinic does not. The clinic asks one question at a time, only after staff say yes." />
        <Section title="Three desks" note={<Chip>Simulated on this page</Chip>}><Desks room={room} id={id} pick={setId} simulated /></Section>
        {ride ? <><Leaves room={room} id={id} /><CameBack room={room} id={id} /></> : <Section title={id === 'imaging' ? 'Scanner on one date' : 'Interpreter on two dates'} note="Fixed demo answers, nobody was asked">
          <ul className="ca-back">{facts.map(([d, w, ok]) => <li key={d}><Tick ok={ok} label={ok ? 'Yes' : 'No'} /><p><b>{d}: {ok ? 'available' : 'not available'}</b>{w}</p></li>)}</ul></Section>}
      </div>
      <Panel note={asked || done || !ride ? `${room.contacts} partner ${room.contacts === 1 ? 'contact' : 'contacts'} made` : ''} actions={<><button id="back-desk" onClick={() => go('openings')}>Back to the opening</button>{ride && !asked && !done && <button id="review-ride" className="primary" onClick={() => { send({ type: 'review' }); go('openings') }}>Review the request</button>}</>}>
        {!ride ? <><h2>{partnerName[id]}</h2><p>There is nothing to press for this desk here. This page plays it with a fixed answer.</p>
          <p>To see what happens when it says no, go back to the opening and change it under Conditions.</p>
          <details><summary>How its agent is limited</summary><Facts rows={[['Tool', id === 'imaging' ? 'read_scan_window' : 'read_coverage'], ['Can read', 'One date at a time'], ['Can change', 'Nothing'], ['Visit must end', `By ${hhmm(f.pickup - 15)}, to catch the ride home`]]} /></details></>
          : done ? <><h2>This opening is confirmed</h2><p>No more partners are contacted for it. Reset the demo to start again.</p></>
          : asked ? <><h2>{room.provider.offer || room.provider.unavailable ? 'You replied as the dispatcher' : 'Now reply as the dispatcher'}</h2><p>This desk is simulated, so you answer for it. In the live system it is a separate website.</p><Dispatch room={room} send={send} left={left} /></>
          : <><h2>{denied ? 'Nothing was sent' : 'Contact the mobility desk?'}</h2><p>{denied ? 'You said no, so the dispatcher never saw a question. You can review it again.' : 'You review the ride request on the opening, next to the schedule it affects. Nothing is sent before you allow it.'}</p></>}
      </Panel>
    </div>
  )
}
