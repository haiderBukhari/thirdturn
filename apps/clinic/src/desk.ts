// Where the room lives. The offline demo keeps it in memory. The live build keeps it on the clinic server and only shows it here.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CLOCK_START } from '@thirdturn/domain/fixture.ts'
import type { Person } from '@thirdturn/domain/kit.ts'
import type { Topic } from '@thirdturn/domain/schedule.ts'
import type { PatientCase } from '@thirdturn/domain/patient.ts'
import { act, errorText, isFresh, newRoom, type Action, type Partner, type Room } from '@thirdturn/domain/room.ts'
import { namesAPatient, nextStep, tools } from '@thirdturn/domain/tools.ts'
import type { Screen } from '@thirdturn/domain/ideas.ts'
import { offerFor, sourcesOf } from './ask.ts'
import { cardFor, goTo, type Hands } from './cards.ts'
import type { Ev } from './views/Runtime.tsx'
import { clearTrace, clockOffset, pressed as staffPressed, record, request, setClock } from './trace.ts'

export const LIVE = import.meta.env.MODE === 'live'
export type Tell = (text: string, bad?: boolean) => void
/** `site` is set since the homepage exists. A place saved before that opens the homepage. */
export interface Saved { site?: number; room?: Room; origin?: number; view?: string; who?: Person }
export interface Invite { url: string; phoneUrl: string | null; joinAt: string; code: string; expiresAt: string }
export interface PartnerSite { origin: string; network: string; tool: string }
/** What only the live build can do. */
export interface Live {
  partners: Record<Partner, PartnerSite>; phone: boolean; generation: number; connected: boolean; /** The partner whose reply is being checked right now. */ reading: Partner | null
  check: (p: Partner, revision?: number, quiet?: boolean) => Promise<void>
  invite: (p: Partner) => Promise<Invite | null>
  link: (who: Person) => Promise<string | null>
}
export interface Desk { room: Room; now: number; send: (...a: Action[]) => void; reset: (then?: Action[]) => void; origin: number; live: Live | null }
const message = (e: unknown) => errorText[(e as Error).message] ?? 'Something went wrong. Nothing was changed.'

export function useLocal(saved: Saved | undefined, tell: Tell): Desk {
  const origin = useRef(saved?.origin ?? Date.now()), clock = () => CLOCK_START + Date.now() - origin.current
  const live = useRef<Room>(saved?.room ?? newRoom())
  const [room, setRoom] = useState(live.current), [now, setNow] = useState(clock)
  // The ref makes a double click see the first click's result, not a stale render.
  const send = useCallback((...actions: Action[]) => {
    try {
      actions.forEach(staffPressed)
      const t = clock()
      live.current = actions.reduce((r, a) => act(r, a, t), live.current)
      tell(''); setNow(t); setRoom(live.current)
    } catch (e) { tell(message(e), true) }
  }, [])
  setClock(CLOCK_START - origin.current)
  const reset = (then: Action[] = []) => { origin.current = Date.now(); setClock(CLOCK_START - origin.current); clearTrace(); live.current = newRoom(); send(...then); setRoom(live.current) }
  useEffect(() => {
    const id = setInterval(() => {
      const t = clock(), next = act(live.current, { type: 'tick' }, t)
      setNow(t)
      if (next !== live.current) { live.current = next; setRoom(next) }
    }, 1000)
    return () => clearInterval(id)
  }, [])
  return { room, now, send, reset, origin: origin.current, live: null }
}

// Every change goes to a server that may be far away. The page shows at once that a press was heard.
let working = 0, pressed: Element | null = null
if (LIVE) addEventListener('click', e => { pressed = (e.target as Element).closest?.('button') ?? null }, true)
const busy = (on: boolean, button: Element | null) => {
  working += on ? 1 : -1; document.documentElement.classList.toggle('working', working > 0)
  if (on) button?.setAttribute('data-working', ''); else button?.removeAttribute('data-working')
}
/** Opens the visitor's room. A server that is just starting, or a reply that got lost, is asked again: with the same cookie the same room comes back. */
async function enterRoom(tries = 3): Promise<Record<string, unknown>> {
  try { const v = await ask('POST', '/api/room', {}, undefined, AbortSignal.timeout(10_000)); if (!v.room) throw new Error('OFFLINE'); return v }
  catch (e) { if (tries < 2 || !['OFFLINE', 'SERVER'].includes((e as Error).message)) throw e; await new Promise(ok => setTimeout(ok, 700)); return enterRoom(tries - 1) }
}
export async function api(method: string, path: string, body?: unknown, bearer?: string): Promise<Record<string, unknown>> {
  if (method === 'GET' || path === '/api/room') return ask(method, path, body, bearer)
  const button = pressed; pressed = null; busy(true, button)
  try { return await ask(method, path, body, bearer) } finally { busy(false, button) }
}
async function ask(method: string, path: string, body?: unknown, bearer?: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
  let r: Response
  const t = performance.now(), done = (out: Record<string, unknown> | null, error?: string) => request(method, path, body, performance.now() - t, out, error)
  try { r = await fetch(path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: signal ?? null }) }
  catch { done(null, 'no reply'); throw new Error('OFFLINE') }
  const out = await r.json().catch(() => ({})) as Record<string, unknown>
  // An error without our own code came from the host in between, so the reply was lost and the server's record decides.
  if (!r.ok) { done(out, String(out.error ?? r.status)); throw new Error(String(out.error ?? 'OFFLINE')) }
  done(out); return out
}
interface View { generation: number; now: number; room: Room; phone: boolean; partners: Record<Partner, PartnerSite>; answered?: boolean }

interface Bridge { connect: () => Promise<void>; request: (type: string, body: unknown) => Promise<Record<string, unknown>>; dispose: () => void }
const bridges = new Map<string, Promise<Bridge>>()
/** One connection per partner, opened only after staff allowed that contact and kept for the replies that follow. */
const bridgeTo = (p: PartnerSite, brand: string) => {
  const open = async () => {
    const path = '/runtime/action-transport.js', { ActionBridgeClient } = await import(/* @vite-ignore */ path) as { ActionBridgeClient: new (url: string, brand: string) => Bridge }
    const client = new ActionBridgeClient(`${p.origin}/bridge/action-bridge.html`, brand); await client.connect(); return client
  }
  if (!bridges.has(p.origin)) { const made = open(); made.catch(() => bridges.delete(p.origin)); bridges.set(p.origin, made) }
  return bridges.get(p.origin)!
}
/** Runs the partner's own published read, on the partner's origin, through the official action bridge. No model is involved. */
async function readBridge(p: PartnerSite, brand: string, reference: string): Promise<Record<string, unknown>> {
  const t = performance.now(), note = (ok: boolean, output?: unknown) => record({ kind: 'request', who: 'Clinic page', title: 'Ran the partner’s own read tool on its site', ms: performance.now() - t, ok, input: { tool: p.tool, reference }, output, at: Date.now() + clockOffset(),
    facts: [['Tool', p.tool], ['Ran at', new URL(p.origin).host], ['Through', 'The official Agentic Web action bridge'], ['Permission', 'Staff allowed this partner first'], ['Used for', 'A hint only. The clinic’s server reads the source itself before it uses anything']] })
  try { const out = await (await bridgeTo(p, brand)).request('execute', { name: p.tool, args: { reference }, requestId: crypto.randomUUID(), slyData: {} }); note(true, out); return out }
  catch { note(false); void bridges.get(p.origin)?.then(b => b.dispose(), () => {}); bridges.delete(p.origin); throw new Error('UNREACHABLE') }
}

export function useLive(tell: Tell): Desk | null {
  const at = useRef<View | null>(null), skew = useRef(0), clock = () => Date.now() + skew.current
  const [view, setView] = useState<View | null>(null), [now, setNow] = useState(Date.now), [connected, setConnected] = useState(false), [reading, setReading] = useState<Partner | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve()), links = useRef<{ generation: number; made: Promise<Record<Person, string>> } | null>(null)
  const take = (v: Record<string, unknown>) => {
    const next = v as unknown as View, was = at.current
    // Replies can cross. An older one never replaces a newer one.
    if (was && (next.generation < was.generation || (next.generation === was.generation && next.room.log.length < was.room.log.length))) return
    skew.current = next.now - Date.now(); setClock(skew.current); at.current = next; setView(next); setNow(clock())
  }
  const refresh = () => api('GET', '/api/room').then(take)
  const failed = async (e: unknown) => { tell(message(e), true); if (['CONFLICT', 'OLD_ROOM', 'OFFLINE', 'EXPIRED', 'ROOM_DONE'].includes((e as Error).message)) await refresh().catch(() => {}) }
  /** One change at a time, in the order they were asked for. */
  const run = <T,>(f: () => Promise<T>): Promise<T> => { const p = queue.current.then(f); queue.current = p.catch(() => {}); return p }
  const post = (action: Action) => api('POST', '/api/act', { generation: at.current!.generation, action }).then(take)
  const last = useRef({ key: '', at: 0 })
  const send = useCallback((...actions: Action[]) => {
    // A double click is one decision. The second half is dropped, not sent and refused.
    const key = JSON.stringify(actions), again = key === last.current.key && Date.now() - last.current.at < 500
    if (again) return
    last.current = { key, at: Date.now() }; actions.forEach(staffPressed)
    void run(async () => { try { tell(''); for (const a of actions) await post(a) } catch (e) { await failed(e) } }) }, [])
  const reset = useCallback((then: Action[] = []) => { void run(async () => { try { clearTrace(); take(await api('POST', '/api/reset', {})); for (const a of then) await post(a) } catch (e) { await failed(e) } }) }, [])
  const check = useCallback((p: Partner, _hint = 0, quiet = false) => run(async () => {
    const v = at.current!
    setReading(p)
    try {
      if (v.room.asked[p] === undefined) throw new Error('NO_REQUEST')
      const read = await readBridge(v.partners[p], p, v.room.scenario)
      // Only the reference and version travel on. The clinic server reads the source itself before it uses anything.
      const out = await api('POST', '/api/read', { generation: v.generation, partner: p, revision: Number(read.revision ?? 0) })
      take(out)
      if (!quiet) tell(out.answered ? '' : 'No reply yet. The dispatcher has not answered.')
    } catch (e) { await failed(e) } finally { setReading(null) }
  }), [])

  useEffect(() => {
    let source: EventSource | undefined, gone = false
    enterRoom().then(v => {
      if (gone) return
      take(v); source = new EventSource('/api/events')
      source.onopen = () => { setConnected(true); void refresh().catch(() => {}) } // Catches up on anything missed while disconnected.
      source.onerror = () => setConnected(false)
      source.onmessage = e => {
        const m = JSON.parse(e.data as string) as { rev?: number; n?: number; partner?: Partner; revision?: number; reset?: boolean }, r = at.current!.room
        if (m.partner) { if (r.asked[m.partner] !== undefined && m.revision! > r.asked[m.partner]!) void check(m.partner, m.revision, true) }
        else if (m.reset || (m.rev && (m.rev !== r.rev || (m.n ?? 0) > r.log.length))) void refresh().catch(() => {})
      }
    }).catch(e => tell(message(e), true))
    const id = setInterval(() => {
      const r = at.current?.room, t = clock()
      setNow(t)
      if (r?.seen && !r.receipt && !r.expiredNoted && !isFresh(r, t)) void refresh().catch(() => {})
    }, 1000)
    return () => { gone = true; source?.close(); clearInterval(id) }
  }, [])

  const extra = useMemo(() => ({
    check,
    invite: (p: Partner) => api('POST', '/api/invite', { generation: at.current!.generation, partner: p }).then(v => v as unknown as Invite, async e => { await failed(e); return null }),
    link: async (who: Person) => {
      const g = at.current!.generation
      if (links.current?.generation !== g) links.current = { generation: g, made: api('POST', '/api/patient-links', { generation: g }).then(v => v.links as Record<Person, string>) }
      try { return (await links.current.made)[who] } catch (e) { links.current = null; await failed(e); return null }
    }
  }), [])

  // Staff said yes to this partner, so its connection is made ready before the reply comes.
  const ride = view?.room.step === 'contacted'
  useEffect(() => { if (ride) void bridgeTo(at.current!.partners.mobility, 'mobility').catch(() => {}) }, [ride])

  // The assistant's tools and consent answers go through this page's own session, never around it.
  useEffect(() => {
    if (!view) return
    const go = (view: string) => dispatchEvent(new CustomEvent('thirdturn:go', { detail: view }))
    const hands: Hands = { ask: q => dispatchEvent(new CustomEvent('thirdturn:ask', { detail: q })), go, act: a => send(a) }, drawn = new Map<string, HTMLElement>()
    ;(globalThis as Record<string, unknown>).thirdturn = {
      read: async (name: string, input: Record<string, unknown> = {}) => {
        await refresh() // The model always gets the server's current record, not what was last drawn.
        const out = tools.find(t => t.name === name && ['clinic_desk', 'plan_reader'].includes(t.agent))!.run(at.current!.room, clock(), input)
        const card = cardFor(name, input, at.current!.room, clock(), hands); if (card) drawn.set(card.key, card.node)
        if (name === 'open_screen' && out.opened) go(goTo(input.screen as Screen))
        return out
      },
      /** What the tools of this question found, ready to show under the answer. */
      cards: () => { const all = [...drawn.values()]; drawn.clear(); return all },
      next: () => nextStep(at.current!.room, clock()), go,
      offer: () => offerFor(at.current!.room, clock()),
      sources: (events: Ev[]) => sourcesOf(events, at.current!.room, at.current!.partners),
      /** Stops a request that names a patient before the card is shown. */
      blocks: (info: { requestText?: string }) => {
        if (typeof info.requestText === 'string' && !namesAPatient(info.requestText)) return false
        tell('Not sent. The assistant’s request named a patient, and names never leave the clinic. Ask again without the name.', true)
        return true
      },
      onConsent: (info: { peerOrigin: string }, decision: string) => run(async () => {
        const v = at.current!, p = (Object.keys(v.partners) as Partner[]).find(k => new URL(v.partners[k].origin).host === info.peerOrigin || v.partners[k].origin === info.peerOrigin)
        if (!p) return 'decline'
        const yes = decision === 'allow'
        // A yes to the mobility desk is the same yes as the button's: it sends the ride request.
        if (p === 'mobility' && v.room.step !== 'contacted' && !v.room.receipt) { await post({ type: 'review' }); await post({ type: yes ? 'allow' : 'deny' }) }
        else if (!v.room.receipt) await post({ type: 'askPartner', partner: p, allow: yes, by: 'assistant' })
        return decision
      })
    }
  }, [!view])
  useEffect(() => { if (view) dispatchEvent(new Event('thirdturn:room')) }, [view?.room.rev, view?.room.log.length])

  return view ? { room: view.room, now, send, reset, origin: 0, live: { ...extra, partners: view.partners, phone: view.phone, generation: view.generation, connected, reading } } : null
}

/** One patient's own session. It asks the server for that person's case and cannot see the room. */
export function usePatient(link: string | null, tell: Tell) {
  const [state, setState] = useState<{ link: string; case: PatientCase } | null>(null), [gone, setGone] = useState(false)
  const read = useCallback(async () => {
    if (!link) return
    try { setState({ link, case: (await api('GET', '/api/patient', undefined, link)).case as PatientCase }) } catch (e) { if (['OLD_ROOM', 'FORBIDDEN'].includes((e as Error).message)) setGone(true) }
  }, [link])
  useEffect(() => { setGone(false); void read(); const id = setInterval(() => { if (!document.hidden) void read() }, 3000); return () => clearInterval(id) }, [read])
  const answer = async (path: string, body: unknown) => {
    try { tell(''); setState({ link: link!, case: (await api('POST', `/api/patient/${path}`, body, link!)).case as PatientCase }) }
    catch (e) { tell(message(e), true); await read() }
  }
  const decide = (c: PatientCase, decision: 'accept' | 'decline') => answer('decision', { version: 1, proposalId: 'CURRENT', revision: c.rev, decision })
  const correct = (c: PatientCase, what: Topic) => answer('correction', { revision: c.rev, what })
  return { case: state?.link === link ? state.case : null, gone, decide, correct }
}
