import { useEffect, useRef, useState } from 'react'
import { renderSVG } from 'uqr'
import { partnerName, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { Icon } from '@thirdturn/ui/ui.tsx'
import type { Invite, Live } from '../desk.ts'
import './care.css'

const staff: Record<Partner, string> = { mobility: 'dispatcher', imaging: 'imaging desk', language: 'interpretation desk' }
/** Hands one request to a person at a partner's own site. Works on this computer always, and on a phone when the server is reachable from one. */
export function Pair({ partner, room, live, now }: { partner: Partner; room: Room; live: Live; now: number }) {
  const [invite, setInvite] = useState<Invite | null>(null), [busy, setBusy] = useState(false), tab = useRef<Window | null>(null)
  useEffect(() => setInvite(null), [room.scenario])
  const left = invite ? Math.ceil((Date.parse(invite.expiresAt) - now) / 1000) : 0, answered = !!room.asked[partner]
  const make = async () => { setBusy(true); const v = await live.invite(partner); setBusy(false); return v }
  // The tab opens inside the click, so browsers do not block it, and gets its one-time address a moment later.
  const openHere = async () => { tab.current = window.open('', `thirdturn-${partner}`); const v = await make(); if (v && tab.current) tab.current.location.href = v.url; else tab.current?.close() }
  return (
    <div className="dispatch pair ca-desk" role="region" aria-label={`Reach the ${staff[partner]}`}>
      <p className="who"><Icon name="partners" />{partnerName[partner]}<span>{new URL(live.partners[partner].origin).host}</span></p>
      <p>This is a separate website with its own record. Only the {staff[partner]} can change the answer there.</p>
      <button id={`open-${partner}`} className={answered ? 'ca-full' : 'primary ca-full'} disabled={busy} onClick={openHere}>Open the {partner === 'mobility' ? 'dispatcher’s desk' : staff[partner]} in a new tab</button>
      {partner === 'mobility' && (invite && left > 0 ? <div className="qr">
        {invite.phoneUrl && <><p><b>Scan with a phone{live.phone && !invite.phoneUrl.startsWith('https:') ? ' on the same network' : ''}.</b> It opens the request.</p>
          <div role="img" aria-label="QR code that opens the dispatcher desk" dangerouslySetInnerHTML={{ __html: renderSVG(invite.phoneUrl, { border: 2 }) }} /></>}
        <p>{invite.phoneUrl ? 'Or open' : 'Open'} <b className="ca-where">{invite.joinAt.replace(/^https?:\/\//, '')}</b> and type</p>
        <p className="ca-codeline"><b className="code">{invite.code.slice(0, 4)}-{invite.code.slice(4)}</b></p>
        <p className="quiet">Works once, for {left} more {left === 1 ? 'second' : 'seconds'}.</p>
        {!invite.phoneUrl && <details><summary>Use a phone instead</summary><p className="quiet">This server only answers on this computer. Start it with <code>npm run start:phone</code> to use a phone on your network.</p></details>}</div>
        : <button id="make-code" className="ca-full" disabled={busy} onClick={async () => setInvite(await make())}>{invite ? 'That code has expired. Make a new one' : live.phone ? 'Use a phone instead' : 'Show a one-time code'}</button>)}
      <p className="ca-listen"><span>{!live.connected ? 'Live updates are paused.' : answered ? 'New replies appear here by themselves.' : 'The reply appears here by itself.'}</span><button id={`check-${partner}`} className="text" onClick={() => live.check(partner)}>Check now</button></p>
    </div>
  )
}
