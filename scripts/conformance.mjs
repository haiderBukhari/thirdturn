// Runs the official checker on all four sites and the official partner check on all three links, side by side.
// The system must be running. --production writes to reports/production. --no-model is for CI, where there is no key: every
// other rule must still pass, and the output says that no model was asked.
// Without either: Set CONFORMANCE_OTARI_API_KEY in your own shell to include one real model request per site.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { networkOf, origins, secure, sites } from '../services/src/config.ts'
const root = new URL('../vendor/agentic-web/', import.meta.url).pathname
const run = (name, args) => new Promise(ok => { let out = ''; const p = spawn(process.execPath, args); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => ok({ name, code, out })) })
const all = await Promise.all([
  ...sites.map(s => run(`${s} site`, [root + 'conformance/check_site.mjs', origins[s] + '/', ...(secure ? [] : ['--local-site'])])),
  ...sites.slice(1).map(s => run(`${s} link`, [root + 'skills/agentify-website/scripts/check_partner.mjs', `${origins[s]}/${networkOf[s]}`, '--origin', origins.clinic]))])
const production = process.argv.includes('--production'), folder = new URL(production ? '../reports/production/' : '../reports/', import.meta.url); mkdirSync(folder, { recursive: true })
if (production && !secure) { console.error('Set the four public https addresses first.'); process.exit(1) }
const unasked = r => process.argv.includes('--no-model') && r.name.endsWith('site') && !/^\s*FAIL\s/m.test(r.out) && /Nothing failed, but the check couldn't make its one real model request/.test(r.out)
if (production) {
  const when = `Run on ${new Date().toISOString()} with the official checker in vendor/agentic-web, unmodified.\n\n`
  for (const s of sites) writeFileSync(new URL(s + '.txt', folder), when + all.find(r => r.name === `${s} site`).out)
  writeFileSync(new URL('peer-links.txt', folder), when + all.filter(r => r.name.endsWith('link')).map(r => `== clinic to ${r.name.split(' ')[0]} ==\n${r.out}`).join('\n'))
} else for (const r of all) writeFileSync(new URL(r.name.replace(' ', '-') + '.txt', folder), r.out)
for (const r of all) { console.log(`${unasked(r) ? 'PASS, no model was asked' : r.code ? 'FAIL' : 'PASS'}  ${r.name}`); if ((r.code && !unasked(r)) || process.argv.includes('--verbose')) console.log(r.out) }
const real = all.filter(r => / P2 page.model/.test(r.out)); if (real.length) console.log(real.every(r => /PASS\s+P2/.test(r.out)) ? 'A real model answered on every site.' : 'No real model request was made or confirmed.')
process.exitCode = all.some(r => r.code && !unasked(r)) ? 1 : 0
