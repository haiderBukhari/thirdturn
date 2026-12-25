import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Icon, Mark } from '@thirdturn/ui/ui.tsx'
import { chapters, type Stop } from './script.ts'
import './tour.css'

/** Time to read a step before the demo presses the button. */
const holdFor = (s: Stop) => Math.max(3000, (s.title.length + s.text.length) * 38)
const covered = () => document.documentElement.classList.contains('asking') || !!document.querySelector('dialog[open], .sheet')
function find(ids: string[]) {
  for (const id of ids) { const el = document.getElementById(id) as HTMLButtonElement | null; if (el && !el.disabled && el.getClientRects().length) return el }
  return null
}
/** Where the visible page ends for this control: at the guide's bar, or at the agent list in split view. */
const floorOf = (el: HTMLElement | null, bar: number) => { const list = document.querySelector('.ob-dock'); return Math.min(innerHeight - bar, list && el && !list.contains(el) ? list.getBoundingClientRect().top : Infinity) }
interface Props { stop: Stop; play: boolean; setPlay: (on: boolean) => void; close: () => void; story: () => void; again: () => void; explore: { id: string; label: string; run: () => void }[] }
/** The guide. A bar that says what is happening and why, and a pointer on the one control that comes next. */
export function Tour({ stop, play, setPlay, close, story, again, explore }: Props) {
  const still = useReducedMotion(), dock = useRef<HTMLElement>(null), spot = useRef<HTMLDivElement>(null), hand = useRef<HTMLDivElement>(null)
  const [here, setHere] = useState(false), running = play && !stop.yours && !stop.end, hold = holdFor(stop)
  useEffect(() => { // The page makes room for the bar, so it never hides anything.
    const bar = dock.current!, set = () => document.documentElement.style.setProperty('--dock', `${bar.offsetHeight + 8}px`), o = new ResizeObserver(set)
    o.observe(bar); set(); return () => { o.disconnect(); document.documentElement.style.removeProperty('--dock') }
  }, [])
  const latest = useRef(stop); latest.current = stop
  useEffect(() => { // Follows the control wherever it is, while the page scrolls or changes.
    let id = 0, shown = false
    const follow = () => {
      const el = covered() ? null : find(latest.current.targets), r = el?.getBoundingClientRect(), floor = floorOf(el, dock.current?.offsetHeight ?? 0)
      const seen = !!r && r.top + r.height / 2 > 0 && r.top + r.height / 2 < floor
      if (r && seen && spot.current && hand.current) {
        Object.assign(spot.current.style, { translate: `${r.left}px ${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
        spot.current.dataset.side = r.top < 70 ? 'below' : 'above'; spot.current.dataset.edge = r.left + r.width / 2 > innerWidth - 80 ? 'end' : r.left + r.width / 2 < 80 ? 'start' : ''
        spot.current.dataset.wide = String(r.width > 250)
        hand.current.style.translate = `${r.left + r.width * .62}px ${r.top + r.height * .6}px`
      }
      if (seen !== shown) { shown = seen; setHere(seen) }
      id = requestAnimationFrame(follow)
    }
    follow(); return () => cancelAnimationFrame(id)
  }, [])
  useEffect(() => { // Bring the next control into view, after the result of the last one has been seen.
    const narrow = matchMedia('(max-width: 1120px)').matches
    const id = setTimeout(() => { const el = covered() ? null : find(stop.targets); if (!el) return; const r = el.getBoundingClientRect(); if (r.top < 64 || r.bottom > floorOf(el, dock.current?.offsetHeight ?? 0) - 12) el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }) }, narrow ? 1500 : 350)
    return () => clearTimeout(id)
  }, [stop.key])
  useEffect(() => {
    if (!running) return
    let id: ReturnType<typeof setTimeout>, tries = 0
    const press = () => {
      const el = document.hidden || covered() ? null : find(stop.targets)
      if (!el) { if (++tries < 400) id = setTimeout(press, 300); return }
      // The page may redraw in between, so the control is looked up again. If nothing changed, the press is repeated.
      hand.current?.classList.add('down'); id = setTimeout(() => { hand.current?.classList.remove('down'); find(stop.targets)?.click(); if (++tries < 400) id = setTimeout(press, 4000) }, still ? 0 : 240)
    }
    id = setTimeout(press, hold); return () => { clearTimeout(id); hand.current?.classList.remove('down') }
  }, [running, stop.key])
  return <>
    <div ref={spot} className="tr-spot" data-on={here && !stop.end} aria-hidden="true">{!running && <b>Click here</b>}</div>
    <div ref={hand} className="tr-hand" data-on={here && running} aria-hidden="true"><svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2.500v20l5.600-4.700 3.700 8.700 4.200-1.800-3.700-8.500h7.400z" /></svg></div>
    <aside ref={dock} className="tr-dock" aria-label="Guided demo">
      <div className="tr-steps" role="img" aria-label={`Part ${stop.chapter + 1} of ${chapters.length}, ${chapters[stop.chapter]}`}><Mark />{chapters.map((c, i) => <i key={c} className={i < stop.chapter ? 'past' : i === stop.chapter ? 'now' : ''} />)}<span>{stop.chapter + 1} of {chapters.length}: {chapters[stop.chapter]}</span></div>
      <div className="tr-text" role="status"><b>{stop.title}</b><p>{stop.text}{stop.yours && play ? <strong> {stop.yours}</strong> : stop.press && !running ? <strong> Press “{stop.press}”.</strong> : null}</p></div>
      <div className="tr-ctl">{stop.end ? <>{explore.map(e => <button key={e.id} id={e.id} type="button" onClick={e.run}>{e.label}</button>)}<button id="guide-again" type="button" className="tr-main" onClick={again}><Icon name="reset" />Play again</button></>
        : <><button id="guide-story" type="button" onClick={story}>What is this?</button><button id="guide-play" type="button" className="tr-main" aria-pressed={play} onClick={() => setPlay(!play)}><Icon name={play ? 'pause' : 'play'} />{play ? 'Pause' : 'Play it for me'}</button></>}
        <button id="guide-close" type="button" className="tr-x" aria-label="Hide the guide" onClick={close}><Icon name="x" /></button></div>
      {running && <i key={stop.key} className="tr-time" style={{ animationDuration: `${hold}ms` }} />}
    </aside>
  </>
}
