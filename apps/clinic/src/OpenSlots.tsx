import { useEffect, useMemo, useRef, useState } from 'react'
// @ts-ignore a text file, read by the build
import clinic from '../../../ThirdTurn-Open-Slots/examples/clinic.csv?raw'
// @ts-ignore a text file, read by the build
import interviews from '../../../ThirdTurn-Open-Slots/examples/interviews.csv?raw'
// @ts-ignore a text file, read by the build
import repairs from '../../../ThirdTurn-Open-Slots/examples/repairs.csv?raw'
import { calendar } from '../../../ThirdTurn-Open-Slots/bench.mjs'
import { parseCsv, type Table } from '../../../ThirdTurn-Open-Slots/csv.mjs'
import { planChain } from '../../../ThirdTurn-Open-Slots/open-slots.mjs'
import { Icon, Mark, word } from '@thirdturn/ui/ui.tsx'
import './open-slots.css'

const REPO = 'https://github.com/haiderBukhari/thirdturn/tree/main/ThirdTurn-Open-Slots', MOST = 12
const samples: [string, string, string][] = [['clinic', 'Clinic visits', clinic], ['interviews', 'University interviews', interviews], ['repairs', 'Workshop repairs', repairs]]
const short = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const later = (iso: string, days: number) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 864e5).toISOString().slice(0, 10)
const people = (n: number) => n === 1 ? 'One person comes' : `${word(n)[0].toUpperCase()}${word(n).slice(1)} people come`
/** Back to the same text people can save, so the table and the file never say different things. */
const toCsv = (t: Table) => ['date,label,earlier,declined', ...t.dates.map((d, i) => [d, i ? /[",]/.test(t.labels[i]) ? `"${t.labels[i].replaceAll('"', '""')}"` : t.labels[i] : '', i ? t.input.earlier[i - 1].map(j => t.dates[j]).join(';') : '', t.input.declined.includes(i) ? 'yes' : ''].join(','))].join('\n') + '\n'

/** The scheduling library on its own, for any calendar. Everything here runs in this page. */
export function OpenSlots() {
  const [table, setTable] = useState(() => parseCsv(clinic)), [sample, setSample] = useState('clinic'), [text, setText] = useState(clinic), [wrong, setWrong] = useState(''), [speed, setSpeed] = useState<[number, number][]>([]), [copied, setCopied] = useState(false)
  const file = useRef<HTMLInputElement>(null), { input, dates, labels } = table, plan = useMemo(() => planChain(input), [input])
  useEffect(() => { const was = document.title; document.title = 'ThirdTurn Open Slots'; return () => { document.title = was } }, [])
  const show = (t: Table) => { setTable(t); setText(toCsv(t)); setWrong(''); setCopied(false) }
  const load = (raw: string, name: string) => { try { show(parseCsv(raw)); setSample(name) } catch (e) { setText(raw); setWrong((e as Error).message) } }
  const edit = (change: Partial<Table['input']>) => { setSample(''); show({ ...table, input: { ...input, ...change } }) }
  const may = (i: number, j: number) => edit({ earlier: input.earlier.map((row, k) => k !== i - 1 ? row : row.includes(j) ? row.filter(x => x !== j) : [...row, j].sort((a, b) => a - b)) })
  const refuse = (i: number) => edit({ declined: input.declined.includes(i) ? input.declined.filter(x => x !== i) : [...input.declined, i].sort((a, b) => a - b) })
  const add = () => { const n = dates.length, last = input.days[n - 1] + 7; let k = n; while (labels.includes(`Person ${k}`)) k++; setSample(''); show({ input: { days: [...input.days, last], earlier: [...input.earlier, [n - 1]], declined: input.declined }, dates: [...dates, later(dates[0], last)], labels: [...labels, `Person ${k}`] }) }
  const drop = () => { const n = dates.length - 1; setSample(''); show({ input: { days: input.days.slice(0, -1), earlier: input.earlier.slice(0, -1), declined: input.declined.filter(i => i !== n) }, dates: dates.slice(0, -1), labels: labels.slice(0, -1) }) }
  const measure = () => setSpeed([10, 100, 1000, 5000].map(size => { const made = calendar(size, 8), start = performance.now(); let runs = 0; do { planChain(made); runs++ } while (performance.now() - start < 60); return [size, (performance.now() - start) / runs] }))
  const moveOf = (i: number) => plan.moves.find(m => m.from === i), step = (i: number) => plan.moves.findIndex(m => m.from === i) + 1, wide = dates.length - 1 > MOST
  const code = `import { planChain } from './open-slots.mjs'\n\nplanChain(${JSON.stringify(input).replaceAll(/"(\w+)":/g, '$1: ').replaceAll(',', ', ').replace(/, (earlier|declined)/g, ',\n  $1').replace('{', '{\n  ').replace(/}$/, '\n}')})`
  return <div className="os">
    <header><a className="name" href="/"><Mark />ThirdTurn</a><nav aria-label="Open Slots"><a href="#table">Your dates</a><a href="#use">Use it</a><a href={REPO} target="_blank" rel="noopener">Source</a></nav></header>
    <main>
      <div className="os-top"><h1>Open Slots</h1><p>One date opens up. Who could move earlier, and who could move into the date they leave? This small library finds the chain that helps the most people. Change the table and it plans again.</p></div>
      <section aria-labelledby="table"><div className="os-bar"><h2 id="table">Who may take which date</h2><div className="seg" role="group" aria-label="Example">{samples.map(([k, name, raw]) => <button key={k} id={`sample-${k}`} type="button" aria-pressed={sample === k} onClick={() => load(raw, k)}>{name}</button>)}</div></div>
        <p className="os-result" role="status"><b>{plan.count ? `${people(plan.count)} earlier.` : 'Nobody can move.'}</b> {plan.count > 0 && <>{plan.daysEarlier} days gained together. {short(dates[plan.open])} is open at the end.</>}</p>
        {wide ? <ol className="os-list" tabIndex={0} aria-label="Moves in order">{plan.moves.slice(0, 200).map(m => <li key={m.from}><b>{labels[m.from]}</b> {short(dates[m.from])} to {short(dates[m.to])}, {m.daysEarlier} days earlier</li>)}</ol>
          : <div className="os-scroll" tabIndex={0} role="region" aria-label="Dates and choices"><table><thead><tr><th scope="col">Booked</th>{dates.map((d, i) => <th scope="col" key={d}>{short(d)}<small>{i ? plan.count && i === plan.open ? 'open at the end' : '' : 'open now'}</small></th>)}<th scope="col">Says no</th></tr></thead>
            <tbody>{dates.slice(1).map((d, k) => { const i = k + 1, no = input.declined.includes(i), m = moveOf(i); return <tr key={d} className={no ? 'no' : ''}><th scope="row">{labels[i]}<small>{m ? `${m.daysEarlier} days earlier` : no ? 'keeps this date' : 'no change'}</small></th>
              {dates.map((_, j) => <td key={j}>{j < i ? <button type="button" id={`may-${i}-${j}`} aria-pressed={input.earlier[k].includes(j)} aria-label={`${labels[i]} may take ${short(dates[j])}${m?.to === j ? `, move ${step(i)}` : ''}`} className={m?.to === j ? 'move' : ''} onClick={() => may(i, j)}>{m?.to === j ? <>{step(i)}</> : input.earlier[k].includes(j) && <Icon name="check" size={15} />}</button> : j === i ? <span className={m ? 'left' : ''}>{m ? 'leaves' : 'booked'}</span> : null}</td>)}
              <td><button type="button" id={`no-${i}`} role="switch" aria-checked={no} aria-label={`${labels[i]} says no`} className="os-no" onClick={() => refuse(i)}><i /></button></td></tr> })}</tbody></table></div>}
        <div className="os-foot"><p>Press a square to allow or remove a date. Numbers show the order of the moves.</p>{!wide && <><button id="add" type="button" onClick={add} disabled={dates.length > MOST}>Add a date</button><button id="drop" type="button" onClick={drop} disabled={dates.length < 3}>Remove the last</button></>}</div>
      </section>
      <section className="os-two" aria-label="Your own table and the call"><div><h2>Bring your own table</h2><p>Paste it or open a file. It is read in this page and sent nowhere. Use labels, not real names.</p>
        <textarea id="csv" aria-label="Table as CSV" spellCheck={false} value={text} onChange={e => { setText(e.target.value); setWrong('') }} />
        <div className="os-foot"><button id="use-csv" type="button" className="primary" onClick={() => load(text, '')}>Plan this table</button><button type="button" onClick={() => file.current?.click()}>Open a CSV file</button><input ref={file} id="file" type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text(), '') }} /></div>
        {wrong && <p className="os-wrong" role="alert">{wrong}.</p>}</div>
        <div id="use"><h2>Use it in your code</h2><p>One file, no dependencies, MIT license. It runs in a browser or in Node.js, and has types.</p>
          {!wide && <pre id="call" tabIndex={0} aria-label="The call">{code}</pre>}<pre id="answer" tabIndex={0} aria-label="The answer">{JSON.stringify({ count: plan.count, daysEarlier: plan.daysEarlier, open: plan.open, moves: plan.moves.slice(0, 5) }, null, 2).replace(/\{\s+"from": (\d+),\s+"to": (\d+),\s+"daysEarlier": (\d+)\s+\}/g, '{ "from": $1, "to": $2, "daysEarlier": $3 }')}</pre>
          <div className="os-foot">{!wide && <button id="copy" type="button" onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true) } catch { setCopied(false) } }}>{copied && <Icon name="check" size={15} />}{copied ? 'Copied' : 'Copy the call'}</button>}<a href={`${REPO}/API.md`} target="_blank" rel="noopener">Read the API</a></div></div></section>
      <section className="os-two"><div><h2>How fast is it here?</h2><p>This plans made-up calendars on your own device. Work grows with the number of dates and choices, not with the number of possible chains.</p><button id="measure" type="button" onClick={measure}>Measure on this device</button>
        {speed.length > 0 && <dl className="os-speed" aria-live="polite">{speed.map(([n, ms]) => <div key={n}><dt>{n.toLocaleString('en-US')} booked dates</dt><dd>{ms < .01 ? 'under 0.01' : ms.toFixed(2)} ms</dd></div>)}</dl>}</div>
        <div><h2>What it does not do</h2><ul><li>It proposes. Every person still has to agree, and your staff still have to confirm.</li><li>It handles one open date and one person per date. Run it once for each calendar.</li><li>It must never decide who is more urgent. Give it only choices your team has already allowed.</li></ul></div></section>
    </main>
    <footer><a className="name" href="/"><Mark />ThirdTurn</a><p>ThirdTurn’s clinic desk checks every plan with this library. The examples are made up.</p></footer>
  </div>
}
