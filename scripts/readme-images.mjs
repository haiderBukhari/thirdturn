// Draws the README's diagrams in the product's own type and colours. Run: node scripts/readme-images.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const root = new URL('../', import.meta.url)
const font = (name, file) => `@font-face{font-family:${name};font-weight:200 900;src:url(data:font/woff2;base64,${readFileSync(new URL(`node_modules/@fontsource-variable/${file}`, root)).toString('base64')})}`
const css = `${font('Geist', 'geist/files/geist-latin-wght-normal.woff2')}${font('Mona', 'mona-sans/files/mona-sans-latin-wght-normal.woff2')}
body{margin:0;background:transparent}text{font:400 13px Geist;fill:#4b5163}.h{font:600 15px Mona;fill:#12141c}.b{font-weight:600;fill:#12141c}.t{font:650 21px Mona;fill:#12141c}.m{font:500 12.5px ui-monospace,Menlo,monospace;fill:#2340d6}.w{fill:#fff;font-weight:600}.s{font-size:12.5px}.c{text-anchor:middle}.e{text-anchor:end}.blue{fill:#2340d6;font-weight:600}.warn{fill:#8a4300;font-weight:600}`
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const text = (x, y, s, c = '') => `<text x="${x}" y="${y}" class="${c}">${esc(s)}</text>`
const box = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 10}" fill="${o.fill ?? '#fff'}" stroke="${o.line ?? '#d5d9e4'}" ${o.dash ? 'stroke-dasharray="4 3"' : ''} stroke-width="${o.sw ?? 1}"/>`
const line = (d, o = {}) => `<path d="${d}" fill="none" stroke="${o.c ?? '#7a8194'}" stroke-width="${o.w ?? 1.5}" ${o.dash ? 'stroke-dasharray="5 4"' : ''} ${o.end === false ? '' : `marker-end="url(#${o.c === '#2340d6' ? 'ab' : 'a'})"`} ${o.start ? 'marker-start="url(#a)"' : ''}/>`
const mark = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect width="26" height="26" rx="7" fill="#2340d6"/><path d="M8 7v12M13 7v12M17.2 7.4l3 11.4" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g>`
const sheet = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 .6 7 4 0 7.4z" fill="#7a8194"/></marker><marker id="ab" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 .6 7 4 0 7.4z" fill="#2340d6"/></marker><pattern id="p" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#eef1ff"/><path d="M0 0v7" stroke="#b9c4fb" stroke-width="3"/></pattern></defs><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="18" fill="#fff" stroke="#d5d9e4"/>${body}</svg>`

function architecture() {
  const band = (y, h, label) => box(24, y, 766, h, { fill: '#f3f5fa', line: '#e3e6ef', r: 14 }) + text(40, y + 25, label, 'b')
  const side = (y, h, title, rows) => box(806, y, 170, h, { fill: '#fff', line: '#e3e6ef', r: 14 }) + text(822, y + 25, title, 'b') + rows.map(([a, b], i) => text(822, y + 52 + i * 46, a, 'b s') + text(822, y + 69 + i * 46, b, 's')).join('')
  const partners = [['Mobility site', 'ride_agent', 'read_ride_offer'], ['Imaging site', 'scan_agent', 'read_scan_window'], ['Interpretation site', 'language_agent', 'read_coverage']]
  const small = [['Mobility', 474], ['Imaging', 575], ['Interpretation', 676]]
  let s = mark(24, 22) + text(62, 42, 'Four websites. Each owns its record, its agent and its rules', 't')
  s += band(66, 284, 'In the visitor’s browser') + box(40, 106, 318, 226)
  s += text(56, 131, 'Clinic site', 'h') + text(56, 151, 'Homepage, application, patient pages', 's')
  s += box(56, 168, 136, 46, { fill: '#eef1ff', line: '#2340d6' }) + text(68, 187, 'clinic_desk', 'm') + text(68, 204, 'explains', 's')
  s += box(206, 168, 136, 46, { fill: '#eef1ff', line: '#2340d6' }) + text(218, 187, 'plan_reader', 'm') + text(218, 204, 'reads the plan', 's') + line('M192 191h12', { c: '#2340d6' })
  s += text(68, 240, 'read_case', 'm') + text(68, 260, 'read_receipt', 'm') + text(218, 240, 'check_plans', 'm') + text(218, 260, 'find_shift', 'm')
  s += line('M56 278h286', { end: false, c: '#e3e6ef', w: 1 }) + text(56, 299, 'Official agentic web runtime, unmodified', 's') + text(56, 317, 'Tools read. None can book', 's')
  partners.forEach(([n, a, t], i) => {
    const y = 106 + i * 79
    s += box(474, y, 300, 68) + text(490, y + 25, n, 'h') + text(490, y + 48, `${a}  →  ${t}`, 'm')
    s += line(`M358 ${y + 34}H470`, { dash: true }) + `<rect x="405" y="${y + 17}" width="18" height="34" fill="#f3f5fa"/><rect x="412" y="${y + 20}" width="4" height="28" rx="2" fill="#12141c"/>`
  })
  s += text(414, 92, 'Staff permission', 'b s c') + text(414, 343, 'closed until staff say yes', 's c')
  s += band(374, 176, 'On the server: one function, four addresses') + box(40, 412, 318, 122)
  s += text(56, 437, 'Clinic service', 'h') + text(56, 460, 'Two solvers must agree, or nothing is shown', 's') + text(56, 480, 'Partner facts are checked at their source', 's') + text(56, 500, 'Answers belong to one revision', 's') + text(56, 520, 'One change, one receipt', 's')
  for (const [n, x] of small) s += box(x, 412, 97, 122) + text(x + 10, 437, n, n.length > 10 ? 'b s' : 'b') + text(x + 10, 462, 'Own desk', 's') + text(x + 10, 482, 'Own session', 's') + text(x + 10, 502, 'Own facts', 's')
  s += line('M358 444H470') + text(414, 435, 'signed question', 's c') + line('M474 482H362') + text(414, 473, 'facts', 's c') + line('M474 520H362') + text(414, 511, 'notice', 's c')
  s += band(574, 104, 'PostgreSQL: one schema and role per site')
  s += box(40, 612, 318, 50) + text(56, 642, 'clinic', 'm') + text(116, 642, 'visits, decisions, receipts', 's')
  for (const [n, x] of [['mobility', 474], ['imaging', 575], ['language', 676]]) s += box(x, 612, 97, 50) + text(x + 10, 642, n, 'm')
  s += line('M334 332V408', { start: true }) + text(344, 366, 'HTTPS and live events', 's') + line('M334 534V608', { start: true })
  for (const [, x] of small) s += line(`M${x + 48} 332V408`, { start: true }) + line(`M${x + 48} 534V608`, { start: true })
  s += side(66, 284, 'Only people act', [['Staff', 'allow and confirm'], ['Dispatcher', 'answers on own site'], ['Each patient', 'says yes or no']]) + text(822, 270, 'The assistant can', 's') + text(822, 288, 'ask. It never agrees', 's') + text(822, 306, 'for anyone.', 's')
  s += side(374, 176, 'Outside services', [['Otari', 'the AI model'], ['ElevenLabs', 'hears and speaks']]) + text(822, 526, 'Keys stay on the server', 's') + line('M790 462H802')
  s += side(574, 104, 'Daily limits', []) + text(822, 624, 'Every use of a key', 's') + text(822, 642, 'is counted here', 's')
  return sheet(1000, 702, s)
}

function story() {
  const names = ['Mina', 'Bilal', 'Jo', 'Noor'], dates = ['7', '14', '21', '28', '4']
  const panel = (x, title, sub, big, small, now, open, tone, keeps) => {
    const col = i => x + 62 + i * 46
    let s = box(x, 74, 306, 372, { fill: '#f7f8fb', line: '#e3e6ef', r: 14 }) + text(x + 18, 104, title, 'h') + text(x + 18, 126, sub, 's')
    s += text(col(1) + 23, 156, 'January', 's c') + text(col(4) + 21, 156, 'Feb', 's c')
    dates.forEach((d, i) => { s += text(col(i) + 21, 176, d, 'b c') })
    s += `<rect x="${col(open)}" y="188" width="42" height="172" rx="8" fill="url(#p)"/>` + text(col(open) + 21, 378, 'open', 'blue s c')
    names.forEach((n, i) => {
      const y = 194 + i * 42, was = i + 1, at = now[i]
      s += text(x + 18, y + 21, n, 'b')
      if (at !== was) s += box(col(was) + 1, y, 40, 32, { fill: 'none', dash: true, line: '#a9b0c2', r: 8 }) + box(col(at) + 1, y, 40, 32, { fill: '#2340d6', line: '#2340d6', r: 8 }) + text(col(at) + 21, y + 21, `−${7 * (was - at)}`, 'w c') + (was - at === 1 ? '' : line(`M${col(was) - 2} ${y + 16}H${col(at) + 46}`, { c: '#2340d6' }))
      else s += box(col(at) + 1, y, 40, 32, { r: 8, line: keeps === i ? '#12141c' : '#c3c9d8', sw: keeps === i ? 1.8 : 1 }) + text(col(at) + 21, y + 21, keeps === i ? 'stays' : '•', keeps === i ? 'b s c' : 'c')
    })
    return s + text(x + 18, 414, big, tone + ' t') + text(x + 18, 434, small, 's')
  }
  let s = mark(24, 22) + text(62, 42, 'Ten minutes earlier, and four people come sooner', 't')
  s += panel(24, 'The shuttle arrives at 09:00', 'Check-in closes at 08:50', 'Nobody can come', 'January 7 is wasted', [1, 2, 3, 4], 0, '')
  s += panel(347, 'The shuttle arrives at 08:50', 'Everyone says yes', '4 people, 28 days', '7 + 7 + 7 + 7 days sooner', [0, 1, 2, 3], 4, '')
  s += panel(670, 'Then Bilal says no', 'Nobody asks why. January 21 is safe', '3 people, 28 days', '7 + 14 + 7 days sooner, those three asked again', [0, 2, 1, 3], 4, '', 1)
  return sheet(1000, 470, s)
}

function request() {
  const lanes = [['Staff', 'a person'], ['Clinic', 'website'], ['Mobility', 'website'], ['Dispatcher', 'a person'], ['Patients', 'people']], X = i => 110 + i * 195
  const steps = [
    [0, 1, 'Find the smallest change'], [1, 0, '10 minutes. May I ask?', 'q'], [0, 1, 'Yes, ask once', 'yes'], [1, 2, 'One question, no names'],
    [3, 2, 'Offers 08:50', 'yes'], [2, 1, 'Notice: something changed'], [1, 2, 'Reads it at the source'], [1, 4, 'Each person sees only their own two dates'],
    [4, 1, 'Yes or no, for this revision only', 'yes'], [0, 1, 'Confirm once', 'yes'], [1, 2, 'Reserve exactly this offer'], [2, 1, 'Reserved'], [1, 0, 'One receipt']
  ]
  let s = mark(24, 22) + text(62, 42, 'How one question travels, and where people decide', 't')
  const top = 72, first = 152, gap = 45, bottom = first + steps.length * gap
  lanes.forEach(([n, k], i) => { const person = k !== 'website'
    s += line(`M${X(i)} ${top + 50}V${bottom}`, { end: false, c: '#d5d9e4', w: 1.5 }) + box(X(i) - 72, top, 144, 50, { fill: person ? '#fff' : '#2340d6', line: person ? '#12141c' : '#2340d6', r: 12 })
    s += text(X(i), top + 22, n, person ? 'h c' : 'w c') + `<text x="${X(i)}" y="${top + 39}" class="s c" ${person ? '' : 'style="fill:#dfe5ff"'}>${k}</text>` })
  steps.forEach(([a, b, t, kind], i) => {
    const y = first + 22 + i * gap, d = Math.sign(b - a), mid = Math.abs(b - a) > 1 ? X(1) + 195 * 1.5 : (X(a) + X(b)) / 2
    s += `<rect x="${mid - t.length * 3.2 - 5}" y="${y - 21}" width="${t.length * 6.4 + 10}" height="17" fill="#fff"/>` + text(mid, y - 8, t, (kind === 'yes' ? 'blue' : 'b') + ' s c') + line(`M${X(a) + d * 5} ${y}H${X(b) - d * 6}`, kind === 'yes' ? { c: '#2340d6', w: 2 } : {}) + `<circle cx="${X(a)}" cy="${y}" r="4" fill="${kind === 'yes' ? '#2340d6' : '#7a8194'}"/>`
  })
  const y = first + 22 + gap
  s += box(X(2) - 72, y - 16, 349, 32, { fill: '#fff6ee', line: '#e8b98f', r: 8 }) + text(X(2) - 58, y + 5, 'If staff say no, nothing is sent. The question ends here', 'warn s')
  s += line(`M24 ${bottom + 16}h28`, { c: '#2340d6', w: 2 }) + text(62, bottom + 20, 'A person’s own decision. The next step waits for it', 's')
  return sheet(1000, bottom + 42, s)
}

function life() {
  const W = 116, X = i => 24 + i * 139.3, y = 78, low = 214
  const main = [['Blocked', 'nobody can', 'take the date'], ['Found', 'smallest change', 'worked out'], ['Asking', 'staff read the', 'exact request'], ['Waiting', 'one question', 'is with mobility'], ['Voting', 'each person', 'is asked'], ['Ready', 'all of them', 'said yes'], ['Done', 'one change,', 'one receipt']]
  const card = (x, top, [t, a, b], o = {}) => box(x, top, W, 80, { r: 12, line: '#c3c9d8', ...o }) + text(x + 11, top + 25, t, o.fill === '#2340d6' ? 'w' : 'h') + [a, b].map((r, i) => `<text x="${x + 11}" y="${top + 47 + i * 18}" style="font-size:12.5px${o.fill === '#2340d6' ? ';fill:#dfe5ff' : ''}">${r}</text>`).join('')
  let s = mark(24, 22) + text(62, 42, 'The life of an opening', 't')
  main.forEach((m, i) => { s += card(X(i), y, m, i === 6 ? { fill: '#2340d6', line: '#2340d6' } : {}); if (i) s += line(`M${X(i - 1) + W} ${y + 40}H${X(i) - 3}`, [3, 4, 6].includes(i) ? { c: '#2340d6', w: 2 } : {}) })
  const side = { fill: '#fff6ee', line: '#e8b98f' }
  s += card(X(2), low, ['Refused', 'nothing is sent,', 'staff can retry'], side) + line(`M${X(2) + 38} ${y + 80}V${low - 3}`, { c: '#2340d6', w: 2 }) + line(`M${X(2) + 78} ${low}V${y + 83}`) + text(X(2) + 28, 190, 'no', 'blue s e')
  s += card(X(3), low, ['Too late', '08:51 misses the', '08:50 check-in'], side) + line(`M${X(3) + 38} ${y + 80}V${low - 3}`, { c: '#2340d6', w: 2 }) + text(X(3) + 28, 190, '08:51', 'blue s e') + line(`M${X(3) + W} ${low + 40}H${X(4) + 26}V${y + 83}`, { c: '#2340d6', w: 2 }) + text(X(4) + 18, 190, '08:50', 'blue s e')
  s += card(X(4) + 46, low, ['New plan', 'others are', 'asked again'], side) + line(`M${X(4) + 66} ${y + 80}V${low - 3}`, { c: '#2340d6', w: 2 }) + text(X(4) + 76, 190, 'no', 'blue s') + line(`M${X(4) + 104} ${low}V${y + 83}`)
  s += card(X(6), low, ['Reply lost', 'look up receipt,', 'do not resend'], side) + line(`M${X(5) + 88} ${y + 80}V${low + 40}H${X(6) - 3}`) + line(`M${X(6) + 58} ${low}V${y + 83}`)
  s += line('M24 326h28', { c: '#2340d6', w: 2 }) + text(62, 330, 'A person’s own decision', 's')
  return sheet(1000, 352, s)
}

const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1000, height: 900 } })
for (const [name, draw] of Object.entries({ architecture, story, request, life })) {
  await page.setContent(`<style>${css}</style>${draw()}`); await page.evaluate(() => document.fonts.ready)
  const outside = await page.evaluate(() => { const s = document.querySelector('svg').getBoundingClientRect(); return [...document.querySelectorAll('text')].filter(t => { const r = t.getBoundingClientRect(); return r.right > s.right - 14 || r.left < 14 || r.bottom > s.bottom - 6 }).map(t => t.textContent) })
  if (outside.length) throw new Error(`${name}: text leaves the picture: ${outside}`)
  await page.locator('svg').screenshot({ path: new URL(`docs/images/${name}.png`, root).pathname, omitBackground: true }); console.log(name)
}
await browser.close()
