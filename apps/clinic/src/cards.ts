// The cards under an answer. Each one is drawn from what a tool really returned for this question, never from the model's words.
import { days, type Person } from '@thirdturn/domain/kit.ts'
import { clockLabel, dateLabel } from '@thirdturn/domain/fixture.ts'
import { ideasFor, personIn, screens, tryIdea, type Screen, type Twist } from '@thirdturn/domain/ideas.ts'
import type { Plan } from '@thirdturn/domain/schedule.ts'
import { currentPlan, inputs, type Action, type Room } from '@thirdturn/domain/room.ts'
import { smallestChange } from '@thirdturn/domain/schedule.ts'
import { USUAL_ARRIVAL, hhmm } from '@thirdturn/domain/fixture.ts'

export interface Hands { ask: (question: string) => void; go: (view: string) => void; act: (a: Action) => void }
type Kid = Node | string | false | null | undefined
const el = (tag: string, cls = '', ...kids: Kid[]) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter((k): k is Node | string => !!k)); return n }
const press = (text: string, run: () => void, cls = '') => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b }
const day = (d: number) => dateLabel(days[d]), people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
const card = (kind: string, label: string, title: string, ...kids: Kid[]) => { const c = el('section', `tc tc-${kind}`, el('p', 'tc-kind', label), el('h3', '', title), ...kids); c.setAttribute('aria-label', `${label}: ${title}`); return c }
const foot = (...kids: Kid[]) => el('div', 'tc-foot', ...kids)
const total = (p: Plan) => p.earlier ? el('p', 'tc-total', el('b', '', people(p.earlier)), ' sooner, ', el('b', '', `${p.waitDays} days`), ' in total') : el('p', 'tc-total none', el('b', '', 'Nobody'), ' can move')
/** Each move as its old and new date on the same five Thursdays. */
const moves = (gains: Plan['gains']) => el('ul', 'tc-moves', ...gains.map(g => el('li', '', el('b', '', g.person), el('span', 'tc-from', day(g.from)), el('i', '', ''), el('span', 'tc-to', day(g.to)), el('small', '', `${g.days} days sooner`))))

export function cardFor(name: string, input: Record<string, unknown>, r: Room, now: number, hands: Hands): { key: string; node: HTMLElement } | null {
  const made = (node: HTMLElement, key = name) => ({ key, node })
  if (name === 'try_idea') {
    const t = tryIdea(r, now, input as Twist); if ('problem' in t) return null
    const side = (label: string, p: Plan, on = false) => el('div', on ? 'tc-side on' : 'tc-side', el('small', '', label), total(p))
    return made(card('idea', 'What-if, tested', t.title, el('div', 'tc-sides', side(t.beforeIs, t.before), side('With this change', t.after, true)), t.after.earlier ? moves(t.after.gains) : el('p', 'tc-why', `${t.why}.`), el('p', 'tc-note', `${t.assumed}. Worked out by two solvers that agree. Nothing was saved or sent.`),
      t.show !== undefined && foot(press('Show it on the page', () => { hands.act({ type: 'whatIf', arrive: t.show! }); hands.go('openings') }))), `${name}${JSON.stringify(input)}`)
  }
  if (name === 'suggest_ideas') return made(card('suggest', 'Ideas for this case', 'What staff could do next', el('ol', 'tc-ideas', ...ideasFor(r, now).map(x => el('li', '', el('b', '', x.title), x.people ? el('span', 'tc-gain', `${people(x.people)}, ${x.days} days`) : null, el('p', '', x.why), el('small', '', `Needs: ${x.needs}`), press('Tell me more', () => hands.ask(x.ask), 'tc-more')))), el('p', 'tc-note', 'Worked out from this case. Staff decide.')))
  if (name === 'find_shift') { const hit = smallestChange({ ...inputs(r, now), arrive: USUAL_ARRIVAL, fresh: true }); return hit && !r.receipt ? made(card('plan', 'Smallest useful change', `The ride arrives ${hit.delta} minutes earlier, by ${hhmm(hit.arrive)}`, total(hit.plan), moves(hit.plan.gains), el('p', 'tc-note', 'Nobody has agreed to it yet.')), 'plan') : null }
  if (name === 'check_plans') { const p = r.receipt ? null : currentPlan(r, now); return p?.earlier ? made(card('plan', 'Plan on the current facts', 'Proposed, not booked', total(p), moves(p.gains)), 'plan') : null }
  if (name === 'read_receipt' && r.receipt && !r.unknown) return made(card('done', 'Confirmed', `Receipt ${r.receipt.id}`, moves(r.receipt.gains), r.bookings?.length ? el('ul', 'tc-list', ...r.bookings.map(b => el('li', b.state === 'lost' ? 'bad' : '', el('b', '', b.what), el('span', '', b.state === 'reserved' ? `Reserved, ${b.id}` : b.state === 'lost' ? 'Cancelled by the partner' : 'Arranged another way')))) : null))
  if (name === 'read_person') {
    const who = String(input.person ?? '') as Person; if (!['Mina', 'Bilal', 'Jo', 'Noor'].includes(who)) return null
    const p = personIn(r, now, who), row = (k: string, v: string) => el('li', '', el('b', '', k), el('span', '', v))
    return made(card('person', 'One patient, clinic only', who, el('ol', 'tc-days', ...days.map((_, d) => { const at = d === p.booked ? 'now' : d === p.offered ? 'offer' : p.could.includes(d) ? 'fits' : ''; return el('li', at, el('b', '', day(d)), el('small', '', { now: 'Booked', offer: 'Offered', fits: 'Fits', '': '' }[at]!)) })),
      el('ul', 'tc-list', row('Needs', p.needs.why.replace(/\.$/, '')), row('Answer', p.answer)), el('p', 'tc-note', 'Never sent to a partner.')), `${name}${who}`)
  }
  if (name === 'read_history') return made(card('log', 'What happened', `${r.log.length} ${r.log.length === 1 ? 'event' : 'events'} so far`, el('ol', 'tc-log', ...r.log.slice(-5).map(e => el('li', e.bad ? 'bad' : '', el('time', '', clockLabel(e.at).slice(0, 5)), el('div', '', el('b', '', e.what), el('small', '', `${e.source}. ${e.result}`))))), foot(press('Open the full activity', () => hands.go('activity')))))
  if (name === 'open_screen') { const s = screens[input.screen as Screen]; return s ? made(card('go', 'Opened for you', s[0], el('p', 'tc-why', `${s[1]}.`), foot(press('Show me', () => { hands.go(goTo(input.screen as Screen)); dispatchEvent(new Event('thirdturn:aside')) }, 'tc-narrow')))) : null }
  return null
}
/** The page has two views of the agents. A question about the agents means the explorer. */
export const goTo = (s: Screen) => s === 'agents' ? 'explorer' : s

/** Outlines the button that a person should press next. Pressing it stays with them. */
export function pointAt(step: string) {
  const label = /["“]([^"”]+)["”]/.exec(step)?.[1]; if (!label) return
  const same = (n: Element) => n.textContent!.trim().replace(/\s+/g, ' ')
  const all = [...document.querySelectorAll<HTMLElement>('main button, main a, .topbar button, .guide button')].filter(b => b.offsetParent), hit = all.find(b => same(b) === label) ?? all.find(b => same(b).startsWith(label)) ?? all.find(b => same(b).includes(label))
  if (!hit) return
  document.querySelectorAll('.tt-point').forEach(b => b.classList.remove('tt-point'))
  hit.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); hit.classList.add('tt-point')
  const off = () => { hit.classList.remove('tt-point'); hit.removeEventListener('click', off) }
  hit.addEventListener('click', off); setTimeout(off, 9000)
}
