// Runs the official checker on all four sites and the official partner check on all three links, side by side.
// The system must be running. Set CONFORMANCE_OTARI_API_KEY in your own shell to include one real model request per site.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { networkOf, origins, secure, sites } from '../services/src/config.ts'
const root = new URL('../vendor/agentic-web/', import.meta.url).pathname
const run = (name, args) => new Promise(ok => { let out = ''; const p = spawn(process.execPath, args); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => ok({ name, code, out })) })
const all = await Promise.all([
  ...sites.map(s => run(`${s} site`, [root + 'conformance/check_site.mjs', origins[s] + '/', ...(secure ? [] : ['--local-site'])])),
  ...sites.slice(1).map(s => run(`${s} link`, [root + 'skills/agentify-website/scripts/check_partner.mjs', `${origins[s]}/${networkOf[s]}`, '--origin', origins.clinic]))])
const folder = new URL('../reports/', import.meta.url); mkdirSync(folder, { recursive: true })
for (const r of all) writeFileSync(new URL(r.name.replace(' ', '-') + '.txt', folder), r.out)
for (const r of all) { console.log(`${r.code ? 'FAIL' : 'PASS'}  ${r.name}`); if (r.code || process.argv.includes('--verbose')) console.log(r.out) }
const real = all.filter(r => / P2 page.model/.test(r.out)); if (real.length) console.log(real.every(r => /PASS\s+P2/.test(r.out)) ? 'A real model answered on every site.' : 'No real model request was made or confirmed.')
process.exitCode = all.some(r => r.code) ? 1 : 0
