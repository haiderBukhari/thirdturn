import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import { agents, tools, type Reading } from '@thirdturn/domain/tools.ts'
import { screens, type Screen } from '@thirdturn/domain/ideas.ts'
import { partnerName, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { dateLabel } from '@thirdturn/domain/fixture.ts'
import { Chip, Facts, Head, Icon, Panel, Section, ease } from '@thirdturn/ui/ui.tsx'
import type { Live } from '../desk.ts'
import { Runtime } from './Runtime.tsx'
import './insights.css'

interface Node { id: string; key: string; name: string; partner?: Partner; reads: string; job: string; never: string[] }
export const nodes: Node[] = [
  { id: 'clinic_desk', key: 'clinic', name: 'Clinic assistant', reads: 'Reads the case, tests ideas and opens screens', job: 'Answers staff questions in plain words, suggests ideas, tests what-ifs, writes short notes and opens the right screen. It gets the current plan from the plan reader, and can ask a partner one question after staff say yes.', never: ['Book, approve or confirm anything', 'Contact a partner without a staff yes', 'Send a name, a medical detail or anyone’s answer', 'Ask why someone said no'] },
  { id: 'plan_reader', key: 'plan', name: 'Plan reader', reads: 'Reads what the scheduling code worked out', job: 'Reads out who could move, and the least the clinic could ask for. The scheduling code does the calculation. The agent only reports it.', never: ['Work out a date or a count itself', 'Contact a partner', 'Change a booking'] },
  { id: 'ride_agent', key: 'mobility', partner: 'mobility', name: 'Mobility desk agent', reads: 'Reads its own ride offer', job: 'Tells the clinic what ride the dispatcher has offered: when it arrives, when it goes home and when the offer ends.', never: ['Book, change or cancel a ride', 'See the clinic’s schedule', 'Learn who the ride is for'] },
  { id: 'Imaging partner', key: 'imaging', partner: 'imaging', name: 'Imaging agent', reads: 'Reads its own scan window', job: 'Tells the clinic whether the 09:00 scanner is free on January 7.', never: ['Book or change a scan', 'Give medical advice', 'Learn who the scan is for'] },
  { id: 'Language partner', key: 'language', partner: 'language', name: 'Interpretation agent', reads: 'Reads its own interpreter hours', job: 'Tells the clinic whether an interpreter is free on January 14 or January 21.', never: ['Book or change an interpreter', 'Learn who needs one', 'See the clinic’s schedule'] }
]
/** The question a person would really ask, for each tool. */
export const asks: Record<string, string> = { read_case: 'What is in the way?', check_plans: 'Who could move now?', find_shift: 'What is the least we could ask for?', try_idea: 'What if the ride came at another time?', suggest_ideas: 'What could we do next?', read_person: 'What about this patient?', read_history: 'What happened so far?', open_screen: 'Where do I find that?', read_receipt: 'Has anything been booked?', read_ride_offer: 'What did the ride desk offer?', read_scan_window: 'Is the scanner free?', read_coverage: 'Is an interpreter free?' }
const n = (v: unknown, one: string, many: string) => `${v} ${v === 1 ? one : many}`
/** One plain sentence per result, made only from the fields the tool returned. */
function say(tool: string, o: Reading): string {
  switch (tool) {
    case 'read_case': return `${o.step_means}. ${o.in_the_way === 'nothing' ? 'Nothing is in the way on the current facts.' : `In the way: ${String(o.in_the_way)}.`} Bookings changed so far: ${o.bookings_changed}.`
    case 'check_plans': return o.people_earlier ? `${n(o.people_earlier, 'person', 'people')} could come earlier, ${o.days_gained} days in total. Status: ${o.status}.` : 'Nobody can move earlier on the current facts. Every booking stays as it is.'
    case 'find_shift': return o.found ? `Ask for the shuttle ${n(o.minutes_earlier, 'minute', 'minutes')} earlier, at ${o.arrive_by}. That would let ${n(o.people_earlier, 'person', 'people')} come earlier. Nobody has agreed to it yet.` : 'No earlier shuttle would help. Something other than the ride is in the way.'
    case 'read_receipt': return o.found ? `Yes. ${n(o.bookings_changed, 'booking', 'bookings')} changed under ${o.operation}, applied ${n(o.applied_times, 'time', 'times')}.` : 'No. There is no receipt, so nothing has been booked.'
    case 'try_idea': return `${o.idea} ${o.people_earlier ? `${n(o.people_earlier, 'person', 'people')} could come earlier, ${o.days_gained} days in total.` : `Nobody could move. ${o.why_nobody_can_move}.`} Nothing was saved or sent.`
    case 'suggest_ideas': return `First idea: ${o.idea_1}`
    case 'read_person': return `${o.person} is booked for ${o.booked_date}. Earlier dates that fit: ${o.earlier_dates_that_fit}. ${o.answer}.`
    case 'read_history': return `${n(o.events_in_total, 'event', 'events')} so far. Partners contacted: ${o.contacts_with_partners_so_far}.`
    case 'open_screen': return `In the chat, this opens ${o.opened}. ${o.shows}.`
    case 'read_ride_offer': return !o.allowed ? 'Not allowed. Staff have not said yes to contacting the ride desk, so nothing was read.' : o.offer === undefined ? `${o.reason}.` : !o.available ? `The last offer, arriving ${o.arrive}, has run out.` : `The ride arrives at ${o.arrive} and goes home at ${o.pickup}. ${o.meets_cutoff ? 'That is in time for check-in.' : 'That is too late for check-in.'}`
    case 'read_scan_window': return `${o.available ? 'Yes' : 'No'}. The ${o.start} scanner on ${dateLabel(String(o.service_date))} is ${o.available ? 'free' : 'offline'}.`
    case 'read_coverage': return `${o.available ? 'Yes' : 'No'}. ${o.available ? 'An interpreter is' : 'No interpreter is'} free on ${dateLabel(String(o.service_date))}.`
    default: return 'The tool ran. Its fields are below.'
  }
}
/** Where the staff permission stands for one partner, read from the room. */
function gate(room: Room, p: Partner): ['open' | 'shut' | 'refused', string] {
  if (p === 'mobility') return room.step === 'contacted' ? ['open', 'Allowed for this request'] : room.step === 'denied' ? ['refused', 'Staff said no'] : room.step === 'consent' ? ['shut', 'Waiting for staff'] : ['shut', 'Not allowed yet']
  if (room.asked[p] !== undefined) return ['open', 'Allowed for this request']
  return room.log.some(e => e.what === `Declined contact with ${partnerName[p]}`) ? ['refused', 'Staff said no'] : ['shut', 'Not allowed yet']
}

export function Agents({ room, now, live }: { room: Room; now: number; live: Live | null }) {
  const shown = live ? tools.filter(t => ['clinic_desk', 'plan_reader'].includes(t.agent)) : tools
  const [who, setWho] = useState('clinic_desk'), [name, setName] = useState('read_case')
  const [choice, setChoice] = useState<string | undefined>()
  const [runs, setRuns] = useState<{ n: number; tool: string; rev: number; out: Reading }[]>([])
  const tool = tools.find(t => t.name === name)!, last = runs.find(r => r.tool === name), me = nodes.find(x => x.id === who)!, own = tools.filter(t => t.agent === who)
  const run = () => setRuns(rs => [{ n: (rs[0]?.n ?? 0) + 1, tool: name, rev: room.rev, out: tool.run(room, now, choice ?? tool.choices?.[0]) }, ...rs].slice(0, 20))
  const pickTool = (t: string) => { setName(t); setChoice(undefined); setWho(tools.find(x => x.name === t)!.agent) }
  const detail = useRef<HTMLDivElement>(null)
  const pick = (id: string) => {
    if (matchMedia('(max-width: 1120px)').matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })) // The description is below on narrow screens.
    setWho(id); const first = shown.find(t => t.agent === id); if (first && tool.agent !== id) { setName(first.name); setChoice(undefined) }
  }
  const site = me.partner && live ? live.partners[me.partner] : null, state = me.partner ? gate(room, me.partner) : null
  const address = !live ? 'Only in the live system' : site ? <a href={`${site.origin}/agent-manifest.json`} target="_blank" rel="noreferrer">{site.network.replace(/^https?:\/\//, '')}</a> : <a href="/agent-manifest.json" target="_blank" rel="noreferrer">{location.host}/agent-manifest.json</a>
  const card = (x: Node) => <button id={`agent-${x.key}`} className="in-node" aria-pressed={x.id === who} onClick={() => pick(x.id)}><b>{x.name}</b><span>{x.reads}</span>
    {x.partner && <span className="in-state">Permission: {gate(room, x.partner)[1].toLowerCase()}</span>}</button>
  return (
    <div className="split">
      <div className="work">
        <Head title="Five agents read. None can book" sub="Each one reads only its own records. The clinic’s assistant must get a staff yes before it asks another site anything." right={live ? <Chip tone="accent">4 published networks</Chip> : <Chip tone="warn">No model connected</Chip>} />
        <Section title="Who may ask whom" note="Select an agent to see its job">
          <div className="in-net">
            <h3 className="in-h1">Clinic site</h3><h3 className="in-h2" aria-hidden="true">Staff permission</h3>
            <div className="in-desk">{card(nodes[0])}</div>
            <p className={who === 'plan_reader' ? 'in-talk in-on' : 'in-talk'}><i aria-hidden="true" /><span>Asks for dates and counts</span></p>
            <div className="in-plan">{card(nodes[1])}</div>
            <h3 className="in-h3">Partner sites<span>, each behind a staff yes</span></h3>
            {nodes.slice(2).map((x, i) => { const [is, says] = gate(room, x.partner!); return <div key={x.id} className={`in-row in-r${i + 1} in-${is} ${who === x.id ? 'in-on' : ''}`}>
              <div className="in-wire" aria-hidden="true"><i className="in-line" /><motion.i className="in-gate" initial={false} animate={{ rotate: is === 'open' ? 68 : 0 }} transition={{ duration: .35, ease }} /><span>{says}</span></div>{card(x)}</div> })}
          </div>
          <p className="quiet">An upright mark is a closed gate. It turns when staff say yes, and that yes covers one request only.</p>
        </Section>
        {live && <Runtime />}
        <Section title="Try a tool" note="Real function, your board, no AI">
          <div className="in-asks" role="group" aria-label="Question">{shown.map(t => <button key={t.name} id={`tool-${t.name}`} aria-pressed={t.name === name} onClick={() => pickTool(t.name)}>{asks[t.name] ?? t.name}</button>)}</div>
          <div className="in-try">
            <div className="spec"><h3>{asks[tool.name] ?? tool.name}</h3><p>{tool.about}</p>
              {tool.choices && <label className="in-date">{tool.input.replace(/^One /, '').replace(/^./, c => c.toUpperCase())} <select id="tool-date" value={choice ?? tool.choices[0]} onChange={e => setChoice(e.target.value)}>{tool.choices.map(c => <option key={c} value={c}>{/^\d{4}-/.test(c) ? dateLabel(c) : tool.name === 'open_screen' ? screens[c as Screen][0] : c}</option>)}</select></label>}
              <button id="run-tool" className="primary" onClick={run}><Icon name="play" size={13} />Get the answer</button>
              <p className="quiet"><code>{tool.name}</code>, used by the {nodes.find(x => x.id === tool.agent)!.name.toLowerCase()}. {tool.name === 'open_screen' ? 'It only changes what you see.' : 'Read only.'}</p></div>
            <div className="in-out" aria-live="polite"><AnimatePresence mode="wait" initial={false}>
              <motion.div key={last ? last.n : name} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .2, ease }}>
                {last ? <><p className="in-say">{say(last.tool, last.out)}</p>{last.rev !== room.rev && <p className="flag">Your board has changed since. Run it again.</p>}
                  <p className="quiet">Run {last.n}, on revision {last.rev}.</p>
                  <details id="raw-fields"><summary>The {Object.keys(last.out).length} raw fields an agent receives</summary><dl>{Object.entries(last.out).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl></details></> : <p className="quiet">The answer appears here.</p>}
              </motion.div></AnimatePresence></div>
          </div>
        </Section>
        {!live && <Runtime offline />}
      </div>
      <Panel note={live ? 'No tool can book' : '0 model calls'} actions={me.partner === 'mobility' && state![0] !== 'open' && !room.receipt ? <a className="button" href="#/openings">Ask on the opening</a> : undefined}>
        <div ref={detail}><motion.div className="pin" key={who} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2, ease }}>
          <h2>{me.name}</h2><p>{me.job}</p>
          <h3>What it can read</h3>
          <ul className="in-reads">{own.map(t => <li key={t.name}><b>{asks[t.name]}</b><span><code>{t.name}</code></span></li>)}</ul>
          <h3>What it can never do</h3>
          <ul className="in-never">{me.never.map(x => <li key={x}><Icon name="x" size={14} />{x}</li>)}</ul>
          <Facts rows={[...(state ? [['Permission', state[1]] as [string, string]] : []), ['Stops when', agents.find(a => a.id === who)!.stops], ['Published at', address]]} />
        </motion.div></div>
        <details><summary>Limits for every agent, set in code</summary><ul className="plain"><li>Every partner contact needs a staff yes</li><li>None of the {tools.length} agent tools can change a booking</li><li>A what-if can never be approved</li><li>Only a staff confirmation changes a booking</li></ul></details>
      </Panel>
    </div>
  )
}
