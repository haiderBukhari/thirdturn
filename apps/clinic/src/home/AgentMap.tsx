import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { CLOCK_START, rideRequest } from '@thirdturn/domain/fixture.ts'
import { act, newRoom, type Partner } from '@thirdturn/domain/room.ts'
import { tools } from '@thirdturn/domain/tools.ts'
import { Icon, ease } from '@thirdturn/ui/ui.tsx'
import { asks, nodes } from '../views/Agents.tsx'
import type { Live } from '../desk.ts'

const site: Record<string, string> = { clinic_desk: 'Clinic', plan_reader: 'Clinic', ride_agent: 'Mobility desk', 'Imaging partner': 'Imaging desk', 'Language partner': 'Interpretation desk' }
const later: [string, string][] = [['Checked facts', 'The clinic’s server reads each partner’s record itself'], ['Two solvers', 'They must agree, or nothing is shown'], ['Each patient', 'Says yes or no on their own page'], ['Staff', 'Confirm once, and partners reserve']]
/** The five agents, the one gate between them, and everything after them that no AI decides. */
export function AgentMap({ live }: { live: Live | null }) {
  const [id, setId] = useState('clinic_desk'), me = nodes.find(n => n.id === id)!, own = tools.filter(t => t.agent === id)
  // The example is made by the real tool, on the made-up case: the clinic’s before anything is asked, the others after an 08:50 offer.
  const [before, after] = useMemo(() => { const first = newRoom(); return [first, [{ type: 'find' }, { type: 'review' }, { type: 'allow' }, { type: 'offer', arrive: 530 }].reduce((r, a) => act(r, a as Parameters<typeof act>[1], CLOCK_START), first)] }, [])
  const answer = useMemo(() => { const out = own[0].run(id === 'clinic_desk' ? before : after, CLOCK_START, own[0].choices?.[0]); return Object.fromEntries(Object.entries(out).filter(([k]) => !/next_step|said_|proposed_moves|^moves$/.test(k)).slice(0, 7)) }, [id])
  const origin = me.partner ? live?.partners[me.partner as Partner].origin : live ? location.origin : undefined
  const node = (key: string) => { const n = nodes.find(x => x.key === key)!; return <button id={`map-${key}`} type="button" className="node" aria-pressed={n.id === id} onClick={() => setId(n.id)}><b>{n.name}</b><span>{n.reads}</span></button> }
  return <section className="agents" id="agents">
    <div className="intro"><h2>Four independent websites. Four published networks. Five agents.</h2><p>Each site runs its own agent on its own address. They can read and explain. None of them can book, and none can reach another site without a staff yes. Choose one to look inside.</p></div>
    <div className="map">
      <div className="flow">
        <h3>On the clinic’s site</h3><div className="pairs">{node('clinic')}{node('plan')}</div>
        <p className="gate"><i aria-hidden="true" /><b>Staff permission</b><span>No means nothing is sent, and the partner never learns there was a question.</span></p>
        <h3>On each partner’s own site</h3><div className="pairs three">{node('mobility')}{node('imaging')}{node('language')}</div>
        <h3 className="rest">After that, no AI decides anything</h3><ol>{later.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
      </div>
      <motion.div className="inside" key={id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25, ease }} aria-live="polite">
        <h3>{me.name}</h3><p>{me.job}</p>
        <dl><div><dt>Website</dt><dd>{origin ? <a href={origin} target="_blank" rel="noopener">{new URL(origin).host}</a> : `${site[id]}, in the live system`}</dd></div>
          <div><dt>Published as</dt><dd>{origin ? <a href={`${origin}/agent-manifest.json`} target="_blank" rel="noopener">agent-manifest.json</a> : 'agent-manifest.json'}</dd></div>
          <div><dt>Tools</dt><dd>{own.map(t => t.name).join(', ')}</dd></div>
          <div><dt>Permission</dt><dd>{me.partner ? 'A staff yes, for each contact' : 'Reads the clinic’s own record only'}</dd></div></dl>
        <div className="talk"><p><b>Asked</b>{asks[own[0].name]}{me.partner === 'mobility' && ` Zone A to Stop C, by ${rideRequest.arriveBy}.`}</p><pre tabIndex={0} aria-label="Example answer">{JSON.stringify(answer, null, 2)}</pre></div>
        <ul>{me.never.slice(0, 3).map(t => <li key={t}><Icon name="x" size={14} />{t}</li>)}</ul>
        <small>The answer above is a real tool run on this page, on the made-up case. No AI and no partner was called.</small>
      </motion.div>
    </div>
  </section>
}
