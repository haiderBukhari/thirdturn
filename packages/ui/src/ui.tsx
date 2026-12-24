import type { ReactNode } from 'react'
import { days } from '@thirdturn/domain/kit.ts'
import { dateLabel } from '@thirdturn/domain/fixture.ts'

export const day = (i: number) => dateLabel(days[i])
const words = ['No', 'One', 'Two', 'Three', 'Four']
export const word = (n: number) => words[n] ?? String(n)
export const list = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`

/** One easing for the whole product. Anything that moves uses it. */
export const ease = [.2, .8, .2, 1] as const

const paths = {
  openings: 'M5 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 8.5h14M7 2.5v3M13 2.5v3',
  people: 'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 17c0-3 2.4-5 5.5-5s5.5 2 5.5 5M13 4.5a3 3 0 0 1 0 5.2M15 12.6c1.7.7 2.6 2.2 2.6 4.4',
  partners: 'M4.7 14.5H3V6a2 2 0 0 1 2-2h7v10.5H8.3M12 7h3l2.5 3.2v4.3h-1.7M12.2 14.5H12M6.5 16.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM14 16.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z',
  agents: 'M6 6h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM10 3v3M8 10.2v1.4M12 10.2v1.4M2 10v3M18 10v3',
  testing: 'M7.5 3v5L3.6 14.8A1.5 1.5 0 0 0 4.9 17h10.2a1.5 1.5 0 0 0 1.3-2.2L12.5 8V3M6 3h8M6 12h8',
  sameday: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4l2.700 1.800', region: 'M10 3v4M10 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4.500 13.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM15.500 13.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM8.500 10.500l-3 3.200M11.500 10.500l3 3.200', pause: 'M7 4.500v11M13 4.500v11',
  activity: 'M4 5h12M4 10h12M4 15h7', reports: 'M4 16V9M10 16V4M16 16v-5', search: 'M9 14A5 5 0 1 0 9 4a5 5 0 0 0 0 10zM13 13l4 4',
  check: 'M4.5 10.5l3.5 3.5 7.5-8', x: 'M5.5 5.5l9 9M14.5 5.5l-9 9', play: 'M6.5 4.5l9 5.5-9 5.5z', menu: 'M3 6h14M3 10h14M3 14h14', theme: 'M10 3a7 7 0 1 0 0 14zM10 3a7 7 0 0 1 0 14', back: 'M16 10H4M9 5l-5 5 5 5', sliders: 'M3 6h8M15 6h2M3 14h2M9 14h8M13 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', reset: 'M4 10a6 6 0 1 0 2-4.5M4 3.5V7h3.5', ask: 'M4.500 4h11A1.500 1.500 0 0 1 17 5.500v7a1.500 1.500 0 0 1-1.500 1.500H9l-3.500 3v-3h-1A1.500 1.500 0 0 1 3 12.500v-7A1.500 1.500 0 0 1 4.500 4z'
} as const
export type IconName = keyof typeof paths
export const Icon = ({ name, size = 16 }: { name: IconName; size?: number }) =>
  <svg className="icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path d={paths[name]} /></svg>

/** Three minutes on a clock face. The third one turns. */
export const Mark = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="mark"><rect width="26" height="26" rx="7" fill="var(--tile,#2340d6)" />
    <path d="M7.200 7.500v11M12.600 7.500v11M20.400 18.200 16.600 7.800" fill="none" stroke="var(--bar,#fff)" strokeWidth="2.700" strokeLinecap="round" /></svg>
)
/** The mark at work: the third bar turns while something loads. */
export const Waiting = ({ text }: { text: string }) => <div className="loading" role="status">
  <svg className="turning" viewBox="4 4 18 18" aria-hidden="true"><path d="M7.200 7.500v11" /><path d="M12.600 7.500v11" /><path d="M20.400 18.200 16.600 7.800" /></svg><p>{text}</p></div>
export const Stuck = ({ text }: { text: string }) => <div className="stuck" role="alert"><Mark /><h1>This page could not open.</h1><p>{text}</p><button className="primary" type="button" onClick={() => location.reload()}>Try again</button></div>
export type Tone = '' | 'accent' | 'ok' | 'warn'
export const Chip = ({ tone = '', children }: { tone?: Tone; children: ReactNode }) => <span className={`chip ${tone}`}>{children}</span>
export const Tick = ({ ok, label }: { ok: boolean; label?: string }) =>
  <span className={ok ? 'tick ok' : 'tick no'} role="img" aria-label={label ?? (ok ? 'Fits' : 'Does not fit')}><Icon name={ok ? 'check' : 'x'} /></span>
export const Facts = ({ rows }: { rows: [string, ReactNode][] }) =>
  <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
export const Head = ({ title, sub, right }: { title: string; sub: ReactNode; right?: ReactNode }) =>
  <header className="head"><div><h1>{title}</h1><p>{sub}</p></div>{right}</header>
export const Section = ({ title, note, children, className = '' }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) =>
  <section className={`section ${className}`} aria-label={title}><div className="shead"><h2>{title}</h2>{note && <span>{note}</span>}</div>{children}</section>
/** The one place decisions and details live. Same frame on every screen. */
export const Panel = ({ children, note, actions }: { children: ReactNode; note?: ReactNode; actions?: ReactNode }) =>
  <aside className="panel"><div className="pbody">{children}</div>{(note || actions) && <div className="pfoot"><span>{note}</span>{actions}</div>}</aside>
