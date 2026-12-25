import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { names, type Person } from '@thirdturn/domain/kit.ts'
import { currentPlan, isFresh, phase, votable, type Action } from '@thirdturn/domain/room.ts'
import { scenarios, type Scenario } from '@thirdturn/domain/selfcheck.ts'
import { Chip, Icon, Mark, Stuck, Waiting, ease, type IconName } from '@thirdturn/ui/ui.tsx'
import { patientCase } from '@thirdturn/domain/patient.ts'
import { nextStep } from '@thirdturn/domain/tools.ts'
import { pointAt } from './cards.ts'
import { Home } from './home/Home.tsx'
import { LIVE, useLive, useLocal, usePatient, type Desk, type Live, type Saved, type Tell } from './desk.ts'
import { Activity } from './views/Activity.tsx'
import { Agents } from './views/Agents.tsx'
import { Conditions } from './views/Conditions.tsx'
import { Opening, statusOf } from './views/Opening.tsx'
import { Palette, type Command } from './views/Palette.tsx'
import { Partners } from './views/Partners.tsx'
import { Patient, type Presenter } from './views/Patient.tsx'
import { Modes, Observatory, Feed, type Mode } from './views/Observatory.tsx'
import { People } from './views/People.tsx'
import { Region } from './views/Region.tsx'
import { Reports } from './views/Reports.tsx'
import { SameDay } from './views/SameDay.tsx'
import { Testing, actionsFor, usableLive } from './views/Testing.tsx'
import { calculate, searched } from './trace.ts'
import { stopFor } from './tour/script.ts'
import { Story } from './tour/Story.tsx'
import { Tour } from './tour/Tour.tsx'

export type View = 'openings' | 'people' | 'partners' | 'activity' | 'sameday' | 'region' | 'agents' | 'testing' | 'reports' | 'patient'
export type Send = (...a: Action[]) => void
export type Go = (v: View, who?: Person) => void
/** The first four are the case itself. The rest is for people who want to look deeper. */
const MAIN = 4
const nav: [Exclude<View, 'patient'>, string][] = [['openings', 'Openings'], ['people', 'People'], ['partners', 'Partners'], ['activity', 'Activity'], ['sameday', 'Same day'], ['region', 'Outage drill'], ['agents', 'Agent explorer'], ['testing', 'Testing'], ['reports', 'Reports']]
/** These cases stand alone. The January 7 room, its revision and its reset do not apply to them. */
const own = new Set<View>(['sameday', 'region'])
/** Screens of the January 7 case, which can be watched as they work. */
const watched = new Set<View>(['openings', 'people', 'partners', 'activity'])
const fromHash = (): { view: View; who?: Person } | null => {
  const [v, p] = location.hash.replace(/^#\/?/, '').split('/')
  if (v === 'patient') return { view: v, who: names.find(n => n.toLowerCase() === p) }
  return nav.some(([k]) => k === v) ? { view: v as View } : null
}

/** The homepage and the application are one page load, so the desk is already open when someone launches it. */
const inApp = () => LIVE ? location.pathname === '/app' : location.hash.startsWith('#/')
const change = (f: () => void) => { // A short cross-fade where the browser has one.
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } }
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(() => flushSync(f)).ready.catch(() => {}); else f()
}
export function App({ saved }: { saved?: Saved }) {
  const [open, setOpen] = useState(() => saved?.site === 2 ? saved.view !== 'home' : inApp())
  const launched = useRef(false)
  const enter = (on: boolean, welcome = on) => { launched.current = welcome; try { history.pushState(null, '', LIVE ? on ? '/app' : '/' : on ? '#/openings' : ' ') } catch { /* Sandboxed frames may refuse. */ } change(() => setOpen(on)); scrollTo(0, 0) }
  useEffect(() => { const back = () => setOpen(inApp()); addEventListener('popstate', back); return () => removeEventListener('popstate', back) }, [])
  useEffect(() => { // The assistant can be asked on the homepage too. Showing a screen then opens the desk first.
    if (open) return
    const to = (e: Event) => { enter(true, false); setTimeout(() => dispatchEvent(new CustomEvent('thirdturn:go', { detail: (e as CustomEvent<string>).detail })), 120) }
    addEventListener('thirdturn:go', to); return () => removeEventListener('thirdturn:go', to)
  }, [open])
  useLayoutEffect(() => { document.documentElement.dataset.open = open ? 'app' : 'home' }, [open])
  useEffect(() => { document.title = open ? 'ThirdTurn clinic desk' : 'ThirdTurn' }, [open])
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null)
  const tell: Tell = useCallback((text, bad = false) => setNotice(text ? { text, bad } : null), [])
  // The build decides this once, so the hook order never changes.
  const desk = LIVE ? useLive(tell) : useLocal(saved, tell)
  useEffect(() => {
    const hot = (window as unknown as { claude?: { hot?: { snapshot?: (f: () => Saved) => void } } }).claude?.hot
    if (!open) hot?.snapshot?.(() => ({ site: 2, view: 'home' }))
  }, [open])
  if (!open) return <Home launch={() => enter(true)} live={desk?.live ?? null} />
  if (!desk) return notice ? <Stuck text={notice.text} /> : null // With nothing here, the page's own waiting screen shows.
  return <Shell saved={saved} desk={desk} launched={launched.current} notice={notice} setNotice={setNotice} tell={tell} leave={() => enter(false)} />
}
function LivePatient({ who, live, now, tell, presenter }: { who: Person; live: Live; now: number; tell: Tell; presenter: Presenter }) {
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => { let on = true; setLink(null); void live.link(who).then(l => { if (on) setLink(l) }); return () => { on = false } }, [who, live.generation])
  const p = usePatient(link, tell)
  return p.case ? <Patient c={p.case} now={now} decide={d => p.decide(p.case!, d)} correct={w => p.correct(p.case!, w)} presenter={presenter} /> : <Waiting text="Opening this person’s own view" />
}
/** The guide is on until someone hides it, and stays hidden for them after that. */
const remembered = () => { try { return localStorage.getItem('tt-guide') !== 'off' } catch { return true } }
interface ShellProps { saved?: Saved; launched: boolean; desk: Desk; notice: { text: string; bad: boolean } | null; setNotice: (n: { text: string; bad: boolean } | null) => void; tell: Tell; leave: () => void }
function Shell({ saved, launched, desk, notice, setNotice, tell, leave }: ShellProps) {
  const { room, now, send, live } = desk
  const [view, setView] = useState<View>((saved?.view === 'home' ? undefined : saved?.view as View) ?? fromHash()?.view ?? 'openings')
  const [who, setWho] = useState<Person>(saved?.who ?? fromHash()?.who ?? 'Bilal')
  const [sheet, setSheet] = useState(false), [palette, setPalette] = useState(false), [menu, setMenu] = useState(false)
  const [mode, setMode] = useState<Mode>('clinic')
  const [guide, setGuide] = useState(remembered), [play, setPlay] = useState(false), [story, setStory] = useState(launched)
  const deep = nav.slice(MAIN).some(([v]) => v === view), [more, setMore] = useState<boolean | null>(null), advanced = more ?? (deep || !guide) // Folded during the guided demo.
  const showGuide = (on: boolean) => { setGuide(on); if (!on) setPlay(false); try { localStorage.setItem('tt-guide', on ? 'on' : 'off') } catch { /* Private windows may refuse. */ } }
  const begin = (auto: boolean) => { setStory(false); showGuide(true); setPlay(auto); if (view !== 'openings' && view !== 'patient') go('openings') }
  const evaluate = () => { setStory(false); showGuide(false); setMore(true); go('openings'); setMode(matchMedia('(max-width: 860px)').matches ? 'agents' : 'split') }
  const go: Go = (v, p) => {
    if (p) setWho(p)
    setView(v); setNotice(null); setMenu(false); if (v !== 'openings') setSheet(false)
    const hash = `#/${v}${v === 'patient' ? `/${(p ?? who).toLowerCase()}` : ''}`
    try { if (location.hash !== hash) history.pushState(null, '', hash) } catch { /* Sandboxed frames may refuse. Navigation still works. */ }
    scrollTo(0, 0); document.querySelector('.body')?.scrollTo(0, 0)
  }
  const reset = (then: Action[] = []) => { go('openings'); setWho('Bilal'); setSheet(false); desk.reset(then) }
  const load = (s: Scenario) => reset(actionsFor(s))
  const flip = () => { const to = document.documentElement.dataset.look === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.look = to; try { localStorage.setItem('tt-look', to) } catch { /* Private windows may refuse. */ } }

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) } }
    const pop = () => { const h = fromHash(); setView(h?.view ?? 'openings'); if (h?.who) setWho(h.who) }
    addEventListener('keydown', key); addEventListener('popstate', pop)
    return () => { removeEventListener('keydown', key); removeEventListener('popstate', pop) }
  }, [])
  useEffect(() => {
    const hot = (window as unknown as { claude?: { hot?: { snapshot?: (f: () => Saved) => void } } }).claude?.hot
    hot?.snapshot?.(() => ({ site: 2, room, origin: desk.origin, view, who }))
  }, [view, who, room])
  useEffect(() => { if (!notice || notice.bad) return; const id = setTimeout(() => setNotice(null), 3000); return () => clearTimeout(id) }, [notice])
  const firstView = useRef(true)
  useEffect(() => { // Keyboard and screen reader users land on the new screen's heading.
    if (firstView.current) { firstView.current = false; return }
    const h = document.querySelector<HTMLElement>('main h1')
    if (h && document.activeElement === document.body) { h.tabIndex = -1; h.focus({ preventScroll: true }) }
  }, [view, who])

  const split = mode === 'split' && watched.has(view)
  useEffect(() => { const to = (e: Event) => { const v = (e as CustomEvent<string>).detail; if (v === 'agents') { go('openings'); setMode('agents') } else if (v === 'next_button') { setMode('clinic'); go('openings'); setSheet(false); setTimeout(() => pointAt(nextStep(room, now)), 220) } else { setMode('clinic'); go(v === 'explorer' ? 'agents' : v as View) } }; addEventListener('thirdturn:go', to); return () => removeEventListener('thirdturn:go', to) })
  const step = room.step === 'blocked' ? 'blocked' : 'found', arrive = room.whatIf?.arrive ?? 0
  useEffect(() => { calculate(room, now) }, [desk.origin, room.scenario, room.rev, arrive]) // One row for each time the facts changed.
  useEffect(() => { if (step === 'found' && !room.seen && !room.receipt) searched(room, now) }, [desk.origin, room.scenario, step])
  const secs = room.seen && isFresh(room, now) ? Math.ceil((Date.parse(room.seen.expiresAt) - now) / 1000) : 0
  const left = secs && !room.receipt ? `Offer open for ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}.` : ''
  const ph = phase(room, now), [status, tone] = statusOf(room, now)
  const commands: Command[] = useMemo(() => [
    ...nav.map(([v, label]) => ({ id: v, label: `Go to ${label}`, group: 'Screens', icon: v as IconName, run: () => go(v) })),
    ...(LIVE ? [['ideas', 'Ask the AI for ideas', 'Give me ideas for this opening'], ['next', 'Ask the AI to show the next button', 'Show me the next button']].map(([id, label, q]) => ({ id: `ask-${id}`, label, group: 'Assistant', icon: 'ask' as IconName, run: () => void dispatchEvent(new CustomEvent('thirdturn:ask', { detail: q })) })) : []),
    { id: 'conditions', label: 'Open conditions', group: 'Actions', icon: 'sliders', run: () => { go('openings'); setSheet(true) } },
    { id: 'guide', label: 'Start the guided demo', group: 'Actions', icon: 'play', run: () => setStory(true) },
    { id: 'theme', label: 'Switch light or dark', group: 'Actions', icon: 'theme', run: flip },
    { id: 'reset', label: 'Reset the demo', group: 'Actions', icon: 'reset', run: () => reset() },
    ...names.map(n => ({ id: n, label: `Open ${n}’s private view`, group: 'People', icon: 'people' as IconName, run: () => go('patient', n) })),
    ...scenarios.filter(s => !LIVE || usableLive(s)).map(s => ({ id: `load-${s.id}`, label: s.label, group: 'Load scenario', icon: 'testing' as IconName, run: () => load(s) }))
  ], [who])

  const fold = <button id="advanced" className="fold" aria-expanded={advanced} onClick={() => setMore(!advanced)}>Advanced workspace<Icon name={advanced ? 'x' : 'sliders'} size={13} /></button>
  const toast = <AnimatePresence>{notice && <motion.div className={notice.bad ? 'toast bad' : 'toast'} role={notice.bad ? 'alert' : 'status'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: .18, ease }}><p>{notice.text}</p><button className="ghost" aria-label="Dismiss" onClick={() => setNotice(null)}><Icon name="x" /></button></motion.div>}</AnimatePresence>
  const away = view !== 'openings' && view !== 'patient' // The guide steps aside on every other screen.
  const tour = <>{story && <Story start={begin} close={() => setStory(false)} explore={() => { setStory(false); showGuide(false); go('openings') }} evaluate={evaluate} />}{guide && !story && !away && <Tour stop={stopFor(room, now, view, who, !!live)} play={play} setPlay={setPlay} close={() => showGuide(false)} story={() => setStory(true)} again={() => { reset(); setPlay(true) }}
    explore={[{ id: 'try-watch', label: 'See what really ran', run: () => { showGuide(false); setMode('agents') } }, { id: 'try-sameday', label: 'Try the same-day case', run: () => go('sameday') }, { id: 'try-region', label: 'Run the outage drill', run: () => go('region') }]} />}</>
  useEffect(() => { if (view === 'patient') dispatchEvent(new Event('thirdturn:close')) }, [view]) // The clinic's assistant has no place beside one patient's own view.
  if (view === 'patient') {
    const next = votable(room, now) ? currentPlan(room, now).route.find(h => h.person !== who && !room.votes.includes(h.person))?.person : undefined
    const presenter: Presenter = { setWho: p => go('patient', p), back: () => go('openings'), next }
    return <MotionConfig reducedMotion="user">{live ? <LivePatient who={who} live={live} now={now} tell={tell} presenter={presenter} />
      : <Patient c={patientCase(room, now, who)} now={now} decide={type => send({ type, who, rev: room.rev })} correct={what => send({ type: 'correct', who, what, rev: room.rev })} presenter={presenter} />}{toast}{tour}</MotionConfig>
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="shell">
        <nav className={menu ? 'side open' : 'side'} aria-label="Main">
          <div className="brand"><a id="home" href={LIVE ? '/' : '#'} aria-label="ThirdTurn homepage" onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); leave() }}><Mark />ThirdTurn</a><button id="menu" className="ghost" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(m => !m)}><Icon name={menu ? 'x' : 'menu'} size={18} /></button></div>
          <ul>{nav.map(([v, label], i) => i >= MAIN && !advanced ? null : <li key={v}>{i === MAIN && fold}<button id={`view-${v}`} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
            {view === v && <motion.i layoutId="current" className="current" transition={{ type: 'spring', duration: .3, bounce: 0 }} />}<Icon name={v} /><span>{label}</span>{v === 'partners' && ph === 'waiting' && <em className="dot" role="img" aria-label="Waiting for a reply" />}{v === 'openings' && !room.receipt && <small>1</small>}</button></li>)}{!advanced && <li>{fold}</li>}</ul>
          <div className="env"><b>Demo clinic</b><p>Synthetic data only. {live ? <>Four separate sites. {live.connected ? 'Live updates on.' : 'Reconnecting, use “Check for a reply”.'}</> : 'Mon, Jan 4, 2027, Toronto time'}</p><button id="theme" className="ghost" onClick={flip}><Icon name="theme" />Light or dark</button></div>
        </nav>
        <div className={split ? 'body ob-split' : 'body'}>
          <div className="topbar">
            <p className="crumbs">{view === 'openings' ? <><span>Openings</span><i aria-hidden="true">/</i><b>Thu, Jan 7</b></> : <b>{nav.find(([v]) => v === view)![1]}</b>}{!own.has(view) && <span className="rev">Revision {room.rev}</span>}{view !== 'openings' && !own.has(view) && <Chip tone={tone}>{status}</Chip>}</p>
            {watched.has(view) && <Modes mode={mode} set={setMode} />}
            <button id="open-palette" className={watched.has(view) ? 'searchbtn slim' : 'searchbtn'} aria-label="Search or run a command ⌘K" onClick={() => setPalette(true)}><Icon name="search" size={14} /><span>Search or run a command</span><kbd>⌘K</kbd></button>
            {view === 'openings' && <button id="open-conditions" aria-expanded={sheet} onClick={() => setSheet(s => !s)}><Icon name="sliders" />Conditions</button>}
            {guide && away && <button id="guide-back" className="coral" onClick={() => go('openings')}><Icon name="play" /><span>Back to the demo</span></button>}
            {!guide && <button id="open-guide" onClick={() => setStory(true)}><Icon name="play" /><span>Show me how</span></button>}
            {LIVE && <button id="ask" className="ask" type="button" aria-expanded="false" aria-controls="assistant" onClick={() => dispatchEvent(new Event('thirdturn:ask'))}><Icon name="ask" /><span>Ask<span className="can-call-only"> or call</span></span></button>}
            {!own.has(view) && <button id="reset" onClick={() => reset()}><Icon name="reset" />Reset</button>}
          </div>
          <motion.main key={`${view}${mode === 'agents'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .14 }}>
            {mode === 'agents' && watched.has(view) ? <Observatory room={room} /> : <>
            {view === 'openings' && <Opening room={room} now={now} send={send} go={go} left={left} live={live} openConditions={() => setSheet(true)} reset={() => reset()} />}
            {view === 'people' && <People room={room} now={now} go={go} />}
            {view === 'partners' && <Partners room={room} now={now} send={send} go={go} left={left} live={live} />}
            {view === 'agents' && <Agents room={room} now={now} live={live} />}
            {view === 'testing' && <Testing load={load} tell={tell} live={!!live} />}
            {view === 'activity' && <Activity room={room} />}
            {view === 'sameday' && <SameDay />}
            {view === 'region' && <Region />}
            {view === 'reports' && <Reports room={room} now={now} />}</>}
          </motion.main>
          {split && <section className="ob-dock" aria-label="Live agent view" tabIndex={0}><h2>Live agent view</h2><Feed room={room} dock /></section>}
        </div>
      </div>
      <AnimatePresence>{sheet && view === 'openings' && <Conditions key="c" live={!!live} toPartners={() => go('partners')} close={() => setSheet(false)} room={room} now={now} send={send} toTesting={() => go('testing')} />}</AnimatePresence>
      {palette && <Palette commands={commands} close={() => setPalette(false)} />}
      {toast}
      {tour}
    </MotionConfig>
  )
}
