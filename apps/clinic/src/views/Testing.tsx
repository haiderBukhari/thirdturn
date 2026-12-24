import { motion, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { names } from '@thirdturn/domain/kit.ts'
import { dateLabel } from '@thirdturn/domain/fixture.ts'
import { lifecycle, runLifecycle, runScenario, scenarios, type Scenario } from '@thirdturn/domain/selfcheck.ts'
import type { Action } from '@thirdturn/domain/room.ts'
import { Head, Icon, Panel, Section, Tick, ease, word } from '@thirdturn/ui/ui.tsx'
import './insights.css'

export const runAll = () => { const t = performance.now(), rows = scenarios.map(runScenario), rules = runLifecycle(); return { rows, rules, ms: performance.now() - t } }
export const actionsFor = (s: Scenario): Action[] => [
  ...(s.declines ?? []).map(who => ({ type: 'refusal' as const, who, on: true })), ...(s.facts ? [{ type: 'facts' as const, patch: s.facts }] : []),
  { type: 'whatIf', arrive: s.arrive, fresh: s.fresh ?? true }]

/** On the live system, facts owned by a partner cannot be set from the clinic. */
export const usableLive = (s: Scenario) => !s.facts || Object.keys(s.facts).every(k => k === 'clearance' || k === 'finish')

/** What each scenario changes, in words. The expected result is always written from the scenario's own numbers. */
const changes: Record<string, string> = {
  usual: 'The shuttle keeps its usual time, 09:00.', late1: 'The shuttle comes at 08:51, one minute after check-in closes.', cutoff: 'The shuttle comes at 08:50 and everyone says yes.',
  bilal: 'Bilal says no and keeps January 21.', jo: 'Jo says no and keeps January 28.', noor: 'Noor says no and keeps February 4.', mina: 'Mina says no, and only Mina is cleared for January 7.',
  lang: 'Bilal says no, and there is no interpreter for Jo on January 14.', scan: 'The January 7 scanner goes offline.', finish: 'The visit may run until 13:00, after the ride home leaves.',
  expired: 'The ride offer runs out before anyone uses it.', clear: 'Staff withdraw Mina’s clearance for January 7.'
}
const groups: [string, string, string[]][] = [
  ['What if the shuttle is still late?', 'One minute decides it.', ['usual', 'late1', 'cutoff']],
  ['What if someone says no?', 'The shuttle comes at 08:50. A no is final, and the plan is worked out again around it.', ['bilal', 'jo', 'noor', 'mina']],
  ['What if something breaks?', 'The shuttle comes at 08:50, but another fact changes.', ['lang', 'scan', 'finish', 'expired', 'clear']]
]
const long = (iso: string) => dateLabel(iso).replace('Jan', 'January').replace('Feb', 'February')
const inWords = ([n, gained, open]: Scenario['expect']) => n ? `${n === names.length ? 'All four' : word(n)} ${n === 1 ? 'person moves' : 'people move'}, ${gained} days gained. ${long(open)} is the date left open.` : `Nobody moves. ${long(open)} stays open.`
const total = scenarios.length + lifecycle.length

export function Testing({ load, tell, live }: { load: (s: Scenario) => void; tell: (t: string) => void; live: boolean }) {
  const [res, setRes] = useState(runAll), [n, setN] = useState(1), [done, setDone] = useState(total), running = done < total
  const calm = useReducedMotion(), busy = useRef(false)
  const all = [...res.rows, ...res.rules], ok = all.slice(0, done).filter(r => r.ok).length
  /** Runs the checks again, one at a time. Each mark appears only once its own check has really finished. */
  const again = async () => {
    if (busy.current) return
    busy.current = true; setN(x => x + 1); setDone(0)
    const next: ReturnType<typeof runAll> = { rows: [...res.rows], rules: [...res.rules], ms: 0 }
    for (let i = 0; i < total; i++) {
      const t = performance.now()
      if (i < scenarios.length) next.rows[i] = runScenario(scenarios[i])
      else { const l = lifecycle[i - scenarios.length]; let pass = false; try { pass = l.test() } catch { /* A check that throws has failed. */ } next.rules[i - scenarios.length] = { label: l.label, ok: pass } }
      next.ms += performance.now() - t
      if (!calm) { setRes({ ...next, rows: [...next.rows], rules: [...next.rules] }); setDone(i + 1); await new Promise(r => setTimeout(r, 45)) }
    }
    setRes({ ...next }); setDone(total); busy.current = false
  }
  const copy = async () => {
    const text = [`ThirdTurn self-checks: ${ok} of ${all.length} pass`, ...res.rows.map(r => `${r.ok ? 'PASS' : 'FAIL'}  ${r.label}  ${r.got.join(', ')}`), ...res.rules.map(r => `${r.ok ? 'PASS' : 'FAIL'}  ${r.label}`)].join('\n')
    try { await navigator.clipboard.writeText(text); tell('Results copied.') } catch { tell('This browser blocked copying.') }
  }
  return (
    <div className="split">
      <div className="work">
        <Head title={`${ok} of ${all.length} checks pass`} sub="They prove three things: nobody moves unless every part of the visit fits, nobody moves without their own yes, and a change is booked only once."
          right={<button id="run-all" className="primary" aria-disabled={running} onClick={() => void again()}><Icon name="play" size={13} />{running ? 'Running' : 'Run all again'}</button>} />
        <div className="in-top"><div className="in-marks" aria-hidden="true">{all.map((r, i) => <i key={i} className={`${i >= done ? '' : r.ok ? 'in-ok' : 'in-bad'} ${i === scenarios.length ? 'in-gap' : ''}`} />)}</div>
          <p className="quiet">One mark per check. Load puts that situation on your board, in place of what is there now.</p></div>
        <p className="sr" role="status">{n > 1 && !running ? `Run ${n} finished. ${ok} of ${all.length} checks pass.` : ''}</p>
        {groups.map(([title, about, ids]) => <Section key={title} title={title} note={`${res.rows.filter((r, i) => ids.includes(r.id) && r.ok && i < done).length} of ${ids.length} pass`}>
          <p>{about}</p>
          <ul className="in-checks">{ids.map(id => {
            const i = scenarios.findIndex(s => s.id === id), r = res.rows[i], ran = i < done
            return <li key={id} className={ran && !r.ok ? 'in-bad' : ''}>
              <motion.span className="in-mark" key={`${n}${ran}`} initial={n > 1 ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: .2, ease }}>{ran ? <Tick ok={r.ok} label={r.ok ? 'Passes' : 'Fails'} /> : <i />}</motion.span>
              <p><b>{changes[id] ?? r.label}</b><span>{inWords(r.expect)}</span>{ran && !r.ok && <strong>Got: {inWords(r.got)}</strong>}</p>
              {live && !usableLive(r) ? <span className="quiet">Set at the partner’s desk</span> : <button id={`s-${id}`} className="small" aria-label={`Load ${r.label}`} onClick={() => load(r)}>Load</button>}</li>
          })}</ul></Section>)}
      </div>
      <Panel note={running ? 'Running' : `Run ${n}, ${res.ms < 1 ? 'under 1' : Math.round(res.ms)} ms of work`} actions={<button id="copy-results" onClick={copy}>Copy results</button>}>
        <h2>Rules that must always hold</h2>
        <p>These run the whole story in code: asking, answering, confirming and losing a reply.</p>
        <ul className="rules">{res.rules.map((l, i) => { const ran = scenarios.length + i < done; return <li key={l.label}><motion.span className="in-mark" key={`${n}${ran}`} initial={n > 1 ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: .2, ease }}>{ran ? <Tick ok={l.ok} label={l.ok ? 'Passes' : 'Fails'} /> : <i />}</motion.span>{l.label}</li> })}</ul>
        <p className="quiet">Every check starts from a clean room and uses the same code as the schedule.</p>
      </Panel>
    </div>
  )
}
