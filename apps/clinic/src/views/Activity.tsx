import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { clockLabel } from '@thirdturn/domain/fixture.ts'
import type { Entry, Room } from '@thirdturn/domain/room.ts'
import { Facts, Head, Icon, ease } from '@thirdturn/ui/ui.tsx'
import './insights.css'

const filters: [string, (e: Entry) => boolean][] = [['Everything', () => true], ['Clinic', e => e.source.startsWith('Clinic desk')], ['Partners', e => /mobility desk/i.test(e.source)], ['Patients', e => e.source.includes('private view')], ['Staff', e => e.source.startsWith('You')], ['Simulation', e => e.source === 'Conditions panel'], ['Problems', e => !!e.bad]]
/** The same five steps the opening shows, plus trials, which are never part of the real proposal. */
const stepOf = (e: Entry) => e.source === 'Conditions panel' ? 'Trials and changed conditions' : e.source.includes('private view') ? 'Patient answers'
  : /^(Confirmed|Repeated|Looked up)/.test(e.what) ? 'Staff confirmation' : /^(Contacted|Declined|Sent)/.test(e.what) ? 'Permission'
  : /^(Read|Published|No earlier)|expired$/.test(e.what) ? 'Partner reply' : 'Check'
const words = (e: Entry) => [clockLabel(e.at), e.source, e.what, e.consent, e.reason, e.result, `revision ${e.rev}`, stepOf(e)].join(' ').toLowerCase()

export function Activity({ room }: { room: Room }) {
  const [f, setF] = useState(0), [q, setQ] = useState(''), [note, setNote] = useState(''), [manual, setManual] = useState(false)
  const old = useRef(room.log.length).current // Entries that arrive while this screen is open fade in.
  const find = q.trim().toLowerCase(), rows = room.log.filter(e => filters[f][1](e) && words(e).includes(find)).reverse()
  const runs: { step: string; rows: Entry[] }[] = []
  for (const e of rows) { const step = stepOf(e); if (runs.at(-1)?.step === step) runs.at(-1)!.rows.push(e); else runs.push({ step, rows: [e] }) }
  const text = () => JSON.stringify(room.log, null, 2), many = `${room.log.length} ${room.log.length === 1 ? 'entry' : 'entries'}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); setManual(false); setNote(`Copied ${many} as JSON.`) } catch { setManual(true); setNote('This browser blocked copying. Select the text below instead.') }
  }
  const save = () => {
    try {
      const url = URL.createObjectURL(new Blob([text()], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href: url, download: 'thirdturn-activity.json' })
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setManual(false); setNote(`Sent ${many} to your downloads as thirdturn-activity.json. If no file appears, copy it instead.`)
    } catch { void copy() }
  }
  return (
    <div className="work wide in-narrow">
      <Head title="Everything that happened, and who allowed it" sub="Use this to answer “who did that, and was it allowed?” The newest step is first. Open a line for its full record."
        right={<div className="in-export"><button id="export-log" onClick={save}>Export as JSON</button><button id="copy-log" className="ghost" onClick={() => void copy()}>Copy</button></div>} />
      <p className="in-note" role="status">{note}</p>
      {manual && <textarea className="in-raw" readOnly aria-label="Activity as JSON" value={text()} onFocus={e => e.currentTarget.select()} />}
      <dl className="totals"><div><dd>{room.contacts}</dd><dt>partner {room.contacts === 1 ? 'contact' : 'contacts'} allowed</dt></div><div><dd>{room.votes.length}</dd><dt>yes answers that still count</dt></div><div><dd>{room.unknown ? 'Unknown' : room.receipt?.gains.length ?? 0}</dd><dt>bookings changed</dt></div></dl>
      <div className="in-tools"><div className="seg wrap" role="group" aria-label="Filter">{filters.map(([t, test], i) => <button key={t} id={`filter-${t}`} aria-pressed={i === f} onClick={() => setF(i)}>{t}<small>{room.log.filter(test).length}</small></button>)}</div>
        <label className="in-find"><Icon name="search" size={14} /><span className="sr">Search the activity</span><input id="search-log" value={q} placeholder="Search, such as Bilal or 08:51" autoComplete="off" onChange={e => setQ(e.target.value)} /></label></div>
      {runs.length ? <ol className="in-log">{runs.map(g => <li key={`${g.step}${g.rows.at(-1)!.n}`}><h2>{g.step}</h2><ul>{g.rows.map(e => (
        <motion.li key={e.n} initial={e.n > old ? { opacity: 0, y: -4 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3, ease }}>
          <details id={`entry-${e.n}`} className={e.bad ? 'in-bad' : ''}><summary><time>{clockLabel(e.at)}</time>
            <span className="in-what"><b>{e.what}</b><span>{e.bad && <em>Problem. </em>}{e.result}</span></span>
            <span className="in-by"><b>{e.source}</b><span>{e.consent}</span></span></summary>
            <Facts rows={[['Time', `${clockLabel(e.at)}, Toronto time`], ['Source', e.source], ['Permission', e.consent], ['Reason', e.reason], ['Revision', e.rev], ['Result', e.result]]} /></details></motion.li>))}</ul></li>)}</ol>
        : <div className="empty in-none"><p>{find ? `Nothing matches “${q.trim()}”${f ? ` under ${filters[f][0]}` : ''}.` : 'Nothing of this kind has happened yet.'}</p><button id="clear-log" onClick={() => { setQ(''); setF(0) }}>Show everything</button></div>}
      {room.log.length < 3 && !find && !f && <p className="in-next"><a className="button" href="#/openings">Go to the opening</a><span>Each step you take there is recorded here.</span></p>}
      <p className="quiet">This record holds no refusal reasons, no keys and no model output. It clears when you reset or reload.</p>
    </div>
  )
}
