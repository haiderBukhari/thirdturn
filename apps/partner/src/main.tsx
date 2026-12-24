import { MotionConfig, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { hhmm } from '@thirdturn/domain/fixture.ts'
import { errorText } from '@thirdturn/domain/room.ts'
import { Chip, Facts, Icon, Mark, ease } from '@thirdturn/ui/ui.tsx'
import '@thirdturn/ui/styles.css'
import { Replies, Reserved } from './request.tsx'

type Site = 'mobility' | 'imaging' | 'language'
interface Fact { windowId?: string; coverageId?: string; serviceDate: string; available: boolean; start: string; durationMin?: number; end?: string }
interface DeskView { now: number; asked: Record<string, unknown>; reference: string; latest: number; notified?: boolean; answered?: boolean; available?: boolean; quote?: { arrive: string; pickup: string; expiresAt: string; revision: number }; windows?: Fact[]; coverage?: Fact[]; reservation?: { id: string; status: string; items: string[] } }
const site = document.documentElement.dataset.site as Site
/** `plan` is the standing schedule, shown before any clinic asks. Day, time, what, and what follows. */
const copy: Record<Site, { name: string; line: string; plan: [string, string, string, string][]; planName: string; owner: string }> = {
  mobility: { name: 'Mobility Desk', line: 'Accessible shuttle rides between Zone A and Stop C.', planName: 'Usual shuttle, Route A', plan: [['Thursday, January 7', '09:00', 'Zone A to Stop C', 'Home 12:30']], owner: 'dispatcher' },
  imaging: { name: 'Imaging Desk', line: 'Scan windows for nearby clinics.', planName: 'Standing scan window', plan: [['Thursday, January 7', '09:00', 'One scanner', '20 minutes']], owner: 'imaging staff' },
  language: { name: 'Interpretation Desk', line: 'Urdu interpreters for clinic visits.', planName: 'Standing coverage', plan: [['Thursday, January 14', '08:45', 'One Urdu interpreter', 'Until 12:15'], ['Thursday, January 21', '08:45', 'One Urdu interpreter', 'Until 12:15']], owner: 'interpretation staff' }
}
const me = copy[site]
async function api(method: string, path: string, body?: unknown): Promise<DeskView> {
  const r = await fetch(path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }).catch(() => { throw new Error('OFFLINE') })
  const out = await r.json().catch(() => ({})) as DeskView & { error?: string }
  if (!r.ok) throw new Error(out.error ?? 'SERVER')
  return out
}
const say = (e: unknown) => errorText[(e as Error).message] ?? 'Something went wrong. Nothing was changed.'
const thursday = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(iso + 'T00:00:00Z'))

function Frame({ children, tag, wide }: { children: ReactNode; tag?: string; wide?: boolean }) {
  return <MotionConfig reducedMotion="user"><div className="surface partner ca-site">
    <header className="partnerbar"><Mark /><b>{me.name}</b><span>Synthetic demo partner</span>{location.pathname === '/' && <button id="ask" className="ask" type="button" aria-expanded="false" aria-controls="assistant" onClick={() => dispatchEvent(new Event('thirdturn:ask'))}>Ask<span className="can-call-only"> or call</span></button>}</header>
    {wide ? <main className="ca-front">{children}</main>
      : <main className="portal"><motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2, ease }}>{tag && <Chip>{tag}</Chip>}{children}</motion.div></main>}</div></MotionConfig>
}
/** Redeems a clinic's one-time code. The desk session it starts lives in a cookie this page cannot read. */
function useCode(open: (d: DeskView) => void) {
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false)
  const redeem = useCallback(async (body: unknown) => { setBusy(true); setNote(''); try { open(await api('POST', '/api/redeem', body)) } catch (e) { setNote(say(e)); setBusy(false) } }, [open])
  return { note, busy, redeem }
}
function CodeForm({ note, busy, redeem, focus }: ReturnType<typeof useCode> & { focus?: boolean }) {
  const [code, setCode] = useState('')
  return <form className="ca-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void redeem({ code }) }}>
    <label htmlFor="code">One-time code</label><input id="code" autoFocus={focus} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9} placeholder="ABCD-2345" aria-describedby={note ? 'code-note' : undefined} aria-invalid={!!note} value={code} onChange={e => setCode(e.target.value)} />
    <button id="redeem" className="primary" disabled={busy || code.replace(/[^a-z0-9]/gi, '').length !== 8}>{busy ? 'Opening…' : 'Open the request'}</button>
    {note && <p id="code-note" className="flag" role="alert">{note}</p>}</form>
}
// The desk is a private page, so it opens fresh, without this page's assistant.
const toDesk = () => location.assign('/desk')
function Home() {
  const form = useCode(toDesk)
  return <Frame wide>
    <section className="ca-intro"><h1>{me.name}</h1><p className="lead">{me.line}</p>
      <h2>{me.planName}</h2><ul className="ca-plan">{me.plan.map(([day, time, what, then]) => <li key={day}><b>{day}</b><b>{time}</b><span>{what}</span><span>{then}</span></li>)}</ul></section>
    <section className="ca-card"><h2>Did a clinic give you a code?</h2><p>It opens the one question they asked. You do not need an account.</p><CodeForm {...form} /></section>
    <section className="ca-intro"><h2>How a request works</h2>
      <ol className="ca-how"><li>A clinic asks one question about a day and a time.</li><li>You open it with the clinic’s code.</li><li>You reply. You can change your reply until the clinic closes the request.</li></ol>
      <details><summary>Who can see and change what</summary><Facts rows={[['Who replies', `Only this site’s ${me.owner}`], ['Clinics can read', 'The current reply to their own question'], ['Never asked for', 'Names, health details or other bookings'], ['This site’s agent', 'Reads the current record for one public reference and cannot change it']]} /></details></section>
  </Frame>
}
function Join({ open }: { open: (d: DeskView) => void }) {
  const form = useCode(useCallback((d: DeskView) => { open(d); history.replaceState(null, '', '/desk') }, [open])), { redeem } = form
  useEffect(() => { // The one-time value leaves the address bar before anything else happens.
    const token = location.hash.slice(1); if (!token) return
    history.replaceState(null, '', '/join'); void redeem({ token })
  }, [redeem])
  return <Frame><h1>{form.busy ? 'Opening the request…' : 'Enter the clinic’s code'}</h1><p className="lead">Eight letters and numbers from the clinic’s screen. A code works once, for two minutes.</p><CodeForm {...form} focus /></Frame>
}
function Desk({ first }: { first: DeskView }) {
  const [d, setD] = useState(first), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [ended, setEnded] = useState(false), [now, setNow] = useState(first.now), title = useRef<HTMLHeadingElement>(null)
  const refresh = useCallback(() => api('GET', '/api/desk').then(v => { setD(o => ({ ...v, notified: v.latest === o.latest ? o.notified : undefined })); setNow(v.now) }, e => { if ((e as Error).message === 'FORBIDDEN') setEnded(true) }), [])
  useEffect(() => { title.current?.focus(); const tick = setInterval(() => setNow(n => n + 1000), 1000), id = setInterval(() => { if (!document.hidden) void refresh() }, 4000); return () => { clearInterval(tick); clearInterval(id) } }, [refresh])
  const reply = async (rest: Record<string, unknown>) => {
    setBusy(true); setNote('')
    try { const v = await api('POST', '/api/desk/reply', { expectedRevision: d.latest, ...rest }); setD(v); setNow(v.now) }
    catch (e) { setNote((e as Error).message === 'CONFLICT' ? 'Someone else changed this first. The current answer is shown now.' : say(e)); await refresh() }
    setBusy(false)
  }
  if (ended) return <Frame><h1>This request has ended.</h1><p className="lead">The clinic closed it, or this session ran out. There is nothing more to do here.</p><p>If the clinic asks again, it will give you a new code.</p><p><a className="button ca-link" href="/">Go to the {me.name}</a></p></Frame>
  const kept = d.reservation?.status === 'reserved' ? d.reservation : undefined
  const secs = d.quote ? Math.max(0, Math.ceil((Date.parse(d.quote.expiresAt) - now) / 1000)) : 0
  const told = d.notified === undefined ? '' : d.notified ? ' The clinic has been told to look.' : ' The clinic could not be told, but it can check for this reply.'
  return <Frame>
    {site === 'mobility' ? <>
      <h1 ref={title} tabIndex={-1}>{kept ? 'This ride is reserved.' : 'Can Route A arrive earlier?'}</h1>
      <p className="ca-trip">A clinic needs one <b>accessible ride</b> from <b>Zone A</b> to <b>Stop C</b> on <b>Thursday, January 7</b>. It must arrive by 08:50.</p>
      {d.reservation?.status === 'cancelled' && <p className="flag"><b>You cancelled {d.reservation.id}.</b> The clinic knows. If you can offer 08:50 again, it can reserve it again.</p>}
      {kept ? <Reserved id={kept.id} what={`Zone A to Stop C, arriving ${d.quote?.arrive ?? '08:50'} on January 7`} busy={busy} withdraw={() => reply({ unavailable: true })} /> : <Replies arrive={d.quote?.arrive} none={d.answered === true && d.available === false} secs={secs} busy={busy} told={told} reply={m => reply(m === null ? { unavailable: true } : { arrive: hhmm(m) })} />}
    </> : <>
      <h1 ref={title} tabIndex={-1}>{site === 'imaging' ? 'Is the scanner available?' : 'Is an interpreter available?'}</h1>
      <p className="lead">The clinic sees what you choose here. Change it only if it is wrong.</p>
      {d.reservation?.status === 'cancelled' && <p className="flag"><b>You cancelled {d.reservation.id}.</b> The clinic knows and has to find another way.</p>}
      {(d.windows ?? d.coverage ?? []).map(f => { const key = (f.windowId ?? f.coverageId)!; return <div key={key} className="ca-fact"><div><b>{thursday(f.serviceDate)}</b><p>{f.start}{f.end ? ` to ${f.end}, Urdu` : `, for ${f.durationMin} minutes`}{key === 'S8' && ', backup scanner, CAD 18'}</p>{kept?.items.includes(key) && <p className="ca-promised"><Icon name="check" size={14} />Reserved for the clinic, {kept.id}. “Not available” cancels it.</p>}</div>
        <div className="ca-pick" role="group" aria-label={`Availability, ${thursday(f.serviceDate)}${key === 'S8' ? ', backup scanner' : ''}`}>{([[true, 'Available'], [false, 'Not available']] as const).map(([v, l]) => <button key={l} id={`${key}-${v ? 'on' : 'off'}`} className={f.available === v ? 'ca-on' : ''} aria-pressed={f.available === v} disabled={busy} onClick={() => { if (f.available !== v) void reply({ key, available: v }) }}>{f.available === v && <Icon name="check" />}{l}</button>)}</div></div> })}
      <p role="status">{d.latest ? `Saved. The clinic can read this now.${told}` : 'This is the standing schedule. Nothing has been changed.'}</p></>}
    {note && <p className="flag" role="alert">{note}</p>}
    <details><summary>More about this request</summary><Facts rows={[['Reference', d.reference], ...(site === 'mobility' ? [['Ride home', '12:30 from Stop C, as usual'], ['Highest fare', 'CAD 0']] as [string, string][] : []), ['Reply number', d.latest || 'None yet'], ['You never see', 'Names, health details or other bookings']]} /></details>
  </Frame>
}
function App() {
  const [d, setD] = useState<DeskView | null>(null), [checked, setChecked] = useState(location.pathname !== '/desk')
  useEffect(() => { if (!checked) api('GET', '/api/desk').then(setD, () => {}).finally(() => setChecked(true)) }, [checked])
  if (location.pathname === '/') return <Home />
  if (!checked) return null
  return d ? <Desk key={d.reference} first={d} /> : <Join open={setD} />
}
createRoot(document.getElementById('root')!).render(<App />)
