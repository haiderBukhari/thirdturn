import { hhmm } from '@thirdturn/domain/fixture.ts'
import type { Room } from '@thirdturn/domain/room.ts'
import { useState } from 'react'
import { Facts, Icon } from '@thirdturn/ui/ui.tsx'
// The partner's own reply part, so the stand-in here looks and reads exactly like the real desk.
import { Replies, Reserved } from '../../../partner/src/request.tsx'
import type { Send } from '../App.tsx'
import './care.css'

/** The mobility desk's own view. Route, stops, day and times. Never a name, a patient or a calendar. */
export function Dispatch({ room, send, left, brief }: { room: Room; send: Send; left: string; brief?: boolean }) {
  const { provider } = room, kept = room.receipt ? room.bookings?.find(b => b.partner === 'mobility') : undefined, [after, setAfter] = useState<number | null>(null)
  const live = provider.asked && room.step === 'contacted' && !room.receipt && !room.unknown
  const [, m, s] = left.match(/(\d+):(\d\d)/) ?? [0, 0, 0]
  return (
    <div className="dispatch ca-desk" role="region" aria-label="Mobility desk, simulated partner">
      <p className="who"><Icon name="partners" />Mobility desk<span>Simulated here</span></p>
      <h3>{live ? 'Can Route A arrive earlier?' : kept?.state === 'reserved' ? 'This ride is reserved' : kept?.state === 'lost' ? 'You cancelled this ride' : 'No open request'}</h3>
      {live ? <>
        <p className="ca-trip">Accessible ride from <b>Zone A</b> to <b>Stop C</b>, Thursday, January 7.</p>
        <Replies arrive={provider.offer?.arrive} none={provider.unavailable} secs={Number(m) * 60 + Number(s)} reply={arrive => send(arrive === null ? { type: 'unavailable' } : { type: 'offer', arrive })} />
        {!brief && <details><summary>More about this ride</summary><Facts rows={[['Ride home', '12:30 from Stop C, as usual'], ['Highest fare', 'CAD 0'], ['Reference', room.scenario]]} /></details>}
      </> : kept?.state === 'reserved' ? <Reserved id={kept.id} what="Zone A to Stop C, arriving 08:50 on January 7" withdraw={() => { setAfter(null); send({ type: 'unavailable' }) }} />
        : kept?.state === 'lost' ? <Replies arrive={after ? hhmm(after) : undefined} none={after === null} secs={after ? 600 : 0} reply={arrive => { setAfter(arrive); send(arrive === null ? { type: 'unavailable' } : { type: 'offer', arrive }) }} />
        : <p className="quiet">{room.receipt ? 'The clinic has finished with this request.' : 'The clinic’s staff must allow contact before this desk sees anything.'}</p>}
    </div>
  )
}
