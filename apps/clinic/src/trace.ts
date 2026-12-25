// What really happened, in order. Every row is written at the moment the thing ran, with its measured time. Nothing is scripted.
import { useSyncExternalStore } from 'react'
import { plan, smallestChange } from '@thirdturn/domain/schedule.ts'
import { inputs, type Action, type Entry, type Room } from '@thirdturn/domain/room.ts'
import type { Ev } from './views/Runtime.tsx'

export const kinds = { person: 'Person', calculation: 'Calculation', request: 'Web request', model: 'AI model', agent: 'Agent', partner: 'Partner' } as const
export type Kind = keyof typeof kinds
export interface Row {
  id: string; at: number; kind: Kind; who: string; title: string; ms?: number; ok: boolean
  /** Shown when the row is opened. Only what is known, in plain words. */
  facts: [string, string][]; input?: unknown; output?: unknown
}
/** One request the clinic's server made to a partner's server, reported by the clinic's server itself. */
export interface Hop { to: string; origin: string; method: string; path: string; ms: number; ok: boolean; at: number; signed: boolean; sent?: unknown; got?: unknown }
export const withheld = 'Patient names, medical information and individual consent decisions'

let rows: Row[] = [], n = 0, offset = 0
const hear = new Set<() => void>()
const put = (next: Row[]) => { rows = next.slice(-300); hear.forEach(f => f()) }
export const record = (r: Omit<Row, 'id' | 'at'> & { at?: number }) => put([...rows, { ...r, id: `x${++n}`, at: r.at ?? Date.now() + offset }])
export const clearTrace = () => put([])
/** The room may run on the server's clock, or on the demo's own. Rows are placed on the same one. */
export const setClock = (o: number) => { offset = o }
export const clockOffset = () => offset
export const useRows = () => useSyncExternalStore(f => { hear.add(f); return () => hear.delete(f) }, () => rows)

const known = { '/api/act': 'Sent one action to the clinic’s server', '/api/read': 'Asked the clinic’s server to read a partner', '/api/reset': 'Started a new room', '/api/invite': 'Asked for a one-time desk code', '/api/patient-links': 'Asked for private patient pages', '/api/patient/decision': 'A patient’s own page sent an answer', '/api/patient/correction': 'A patient’s own page sent a correction' } as Record<string, string>
/** A request from this page. Codes, links and answers are secrets of the person they belong to, so their content is never copied here. */
export function request(method: string, path: string, body: unknown, ms: number, out: Record<string, unknown> | null, error?: string) {
  if (!known[path]) return // Quiet refreshes would bury the story.
  const open = path === '/api/act' || path === '/api/read', room = out?.room as Room | undefined
  record({ kind: 'request', who: path.includes('/patient') ? 'Patient’s page' : 'Clinic page', title: known[path], ms, ok: !error, facts: [['Request', `${method} ${path}`], ['To', location.host], ['Answer', error ? `Refused, ${error}` : room ? `Accepted, revision ${room.rev}` : 'Accepted'], ...(open ? [] : [['Content', 'Not copied here, because it opens a private page'] as [string, string]])], input: open ? body : undefined })
  for (const h of (out?.calls as Hop[] | undefined) ?? []) record({ kind: 'request', who: 'Clinic server', title: hopTitle(h), ms: h.ms, ok: h.ok, at: h.at + offset, input: h.sent, output: h.got,
    facts: [['Request', `${h.method} ${h.path}`], ['To', new URL(h.origin).host], ['Checked by', h.signed ? 'A signature only our own servers can make' : 'The fact’s shape, day, reference and revision'], ['Never sent', withheld]] })
}
const hopTitle = (h: Hop) => { const s = `the ${{ mobility: 'mobility', imaging: 'imaging', language: 'interpretation' }[h.to] ?? h.to} site`
  return h.path.startsWith('/api/facts') ? `Read ${s} at its source` : h.path.endsWith('/release') ? `Gave a reservation back to ${s}` : h.path === '/api/reservations' ? `Reserved with ${s}` : h.path.endsWith('/close') ? `Closed the request at ${s}` : h.path === '/api/requests' ? `Sent one question to ${s}` : `Asked ${s} for a one-time code` }

/** Runs the two solvers again on the facts now on screen, and records what they were given, what they said and how long they took. */
export function calculate(room: Room, now: number) {
  const i = inputs(room, now), t = performance.now(), p = plan(i), ms = performance.now() - t
  record({ kind: 'calculation', who: 'Scheduling code', title: p.earlier ? `Worked out who can move: ${p.earlier} ${p.earlier === 1 ? 'person' : 'people'}, ${p.waitDays} days` : 'Worked out who can move: nobody', ms, ok: true,
    facts: [['Method', 'Two solvers written in different ways'], ['Check', 'Both gave the same dates'], ['Revision', String(room.rev)], ['AI used', 'None']], input: i, output: { earlier: p.earlier, daysGained: p.waitDays, slots: p.slots, openSlot: p.open } })
}
export function searched(room: Room, now: number) {
  const i = { ...inputs(room, now), arrive: 540, fresh: true }, t = performance.now(), hit = smallestChange(i), ms = performance.now() - t
  record({ kind: 'calculation', who: 'Scheduling code', title: hit ? `Found the smallest change: ${hit.delta} minutes` : 'Looked for a smallest change: none helps', ms, ok: true, facts: [['Method', 'Every arrival from 0 to 30 minutes earlier'], ['Revision', String(room.rev)], ['AI used', 'None']], input: i, output: hit ? { minutesEarlier: hit.delta, arrive: hit.arrive, people: hit.plan.earlier, daysGained: hit.plan.waitDays } : null })
}

/** Presses that the room's own record keeps under what happened next, so the person who pressed is shown as well. */
const presses: Partial<Record<Action['type'], string>> = { find: 'Asked for the smallest change', review: 'Opened the request to read it', allow: 'Said yes to contacting the mobility desk', confirm: 'Pressed confirm' }
export const pressed = (a: Action) => { const title = presses[a.type]; if (title) record({ kind: 'person', who: 'You, as staff', title, ok: true, facts: [['Where', 'The clinic desk']] }) }
const ofEntry = (e: Entry): Row => {
  const kind: Kind = /^You|private view|Conditions/.test(e.source) ? 'person' : /mobility desk|simulated/i.test(e.source) ? 'partner' : e.source === 'Assistant' ? 'agent' : /^(Read|Reserved)|expired|cancelled/.test(e.what) ? 'partner' : 'calculation'
  return { id: `e${e.n}`, at: e.at, kind, who: e.source, title: e.what, ok: !e.bad, facts: [['Permission', e.consent], ['Reason', e.reason], ['Result', e.result], ['Revision', String(e.rev)]] }
}
interface Model extends Ev { model?: string; respModel?: string; usage?: { input_tokens?: number; output_tokens?: number }; routerHost?: string; mock?: boolean; toolCalls?: string[]; resultPreview?: string }
const agent: Record<string, string> = { clinic_desk: 'Clinic assistant', plan_reader: 'Plan reader', dispatch_reader: 'Mobility desk agent', scan_reader: 'Imaging agent', coverage_reader: 'Interpretation agent' }
/** Rows from the official runtime's own trace. Internal reasoning is never recorded there and never shown here. */
export function ofRuntime(events: Ev[]): Row[] {
  const spans = new Map<string, Model>(), items: Model[] = []
  for (const e of events as Model[]) {
    if (e.phase === 'update') continue
    const was = e.id ? spans.get(e.id) : undefined
    if (was) Object.assign(was, e, { seq: was.seq, wall: was.wall }); else { const c = { ...e }; items.push(c); if (e.id) spans.set(e.id, c) }
  }
  const by = (e: Model) => { let at: Model | undefined = e; for (let i = 0; at && i < 20; i++) { if (at.agent) return agent[at.agent] ?? at.agent; at = at.parent ? spans.get(at.parent) : undefined } return 'Clinic assistant' }
  return items.flatMap((e): Row[] => {
    const base = { id: `r${e.seq}`, at: e.wall + offset, ms: e.durationMs, ok: e.status !== 'error' }, where: [string, string][] = e.origin ? [['Runs on', e.origin]] : [], bad: [string, string][] = e.error ? [['Problem', e.error]] : []
    const running = e.status === 'running' ? ', still running' : ''
    if (e.kind === 'run') return [{ ...base, kind: 'person', who: 'You, as staff', title: 'Asked the assistant a question', facts: bad, input: (e.input ?? '').split('\n\n(Asked aloud')[0], output: e.answerPreview }]
    if (e.kind === 'agent') return [{ ...base, kind: 'agent', who: by(e), title: `Started work${running}`, facts: [...where, ...bad] }]
    if (e.kind === 'model_call') return [{ ...base, kind: 'model', who: by(e), title: e.toolCalls?.length ? `Chose to call ${e.toolCalls.map(t => t.replace(/^website_/, '')).join(', ')}` : `Wrote a reply${running}`, facts: [['Model', `${e.respModel ?? e.model ?? 'Not reported'}${e.mock ? ', a stand-in with no AI' : ''}`], ['Through', e.routerHost ?? 'Not reported'], ...(e.usage ? [['Tokens', `${e.usage.input_tokens ?? '?'} in, ${e.usage.output_tokens ?? '?'} out`] as [string, string]] : []), ...where, ...bad] }]
    if (e.kind === 'tool' && !/^(agent|remote network|linked network)$/.test(e.toolKind ?? '')) return [{ ...base, kind: 'agent', who: by(e), title: `Ran the tool ${(e.tool ?? '').replace(/^website_/, '')}`, facts: [...where, ['Can change', /open_screen$/.test(e.tool ?? '') ? 'What is on your screen, and nothing else' : 'Nothing. It only reads'], ...bad], output: e.resultPreview }]
    if (e.kind === 'consent') return [{ ...base, kind: 'person', who: 'You, as staff', title: 'Said no to contacting a partner', facts: [['Partner', e.peerOrigin ?? 'Not reported'], ['Result', 'Nothing was sent']] }]
    if (e.kind === 'remote_fetch') return [{ ...base, kind: 'request', who: 'Agent runtime', title: 'Loaded a partner’s published agent', facts: [['From', e.peerOrigin ?? 'Not reported'], ...bad] }]
    if (e.kind === 'remote_call') return [{ ...base, kind: 'agent', who: by(e), title: `Asked ${e.brand ?? 'a partner'}’s own agent`, facts: [['Partner', e.peerOrigin ?? 'Not reported'], ['Permission', 'Staff said yes on the card first'], ['Never sent', withheld], ...bad], output: e.responsePreview }]
    return []
  })
}
export const merged = (room: Room, mine: Row[], events: Ev[]) => [...room.log.map(ofEntry), ...mine, ...ofRuntime(events)].sort((a, b) => a.at - b.at)
