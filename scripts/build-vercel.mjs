// Turns the normal build into Vercel's Build Output: one function that holds the four sites, picked by host name.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'
import { origins, sites } from '../services/src/config.ts'

if (process.env.VERCEL) {
  const missing = sites.map(s => `${s.toUpperCase()}_ORIGIN`).filter(n => !process.env[n]?.startsWith('https://'))
  if (missing.length) throw new Error(`Set these to the four public https addresses first: ${missing.join(', ')}. The published agent files name them.`)
}
await import('./build.mjs')
const root = fileURLToPath(new URL('../', import.meta.url)), out = root + '.vercel/output/', fn = out + 'functions/app.func/'
await rm(out, { recursive: true, force: true }); await mkdir(out + 'static', { recursive: true })
// The bundle keeps the source's depth, so "../../dist" and "../../db" mean the same folder there as here.
const bundle = await rolldown({ input: root + 'services/src/vercel.ts', platform: 'node', external: ['pg-native'] })
await bundle.write({ file: fn + 'services/src/index.mjs', format: 'esm', codeSplitting: false })
await Promise.all([
  cp(root + 'db/schema.sql', fn + 'db/schema.sql'), cp(root + 'ThirdTurn-Engineering-Kit/contracts', fn + 'ThirdTurn-Engineering-Kit/contracts', { recursive: true }), ...sites.map(s => cp(`${root}dist/${s}`, `${fn}dist/${s}`, { recursive: true })),
  writeFile(fn + '.vc-config.json', JSON.stringify({ runtime: 'nodejs24.x', handler: 'services/src/index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 300 }, null, 2)),
  writeFile(out + 'config.json', JSON.stringify({ version: 3, routes: [{ src: '/(.*)', dest: '/app' }] }, null, 2))
])
console.log(`Built .vercel/output for ${Object.values(origins).join(', ')}`)
