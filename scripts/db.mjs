// A private PostgreSQL cluster for this project in .data/pg, reachable only through a local socket.
// It never touches a PostgreSQL server you already run. Set DATABASE_URL to use your own database instead.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
process.env.LC_ALL ||= 'en_US.UTF-8' // Without a locale, PostgreSQL on macOS refuses to start.
const root = new URL('../.data/', import.meta.url).pathname, data = root + 'pg'
if (process.env.DATABASE_URL) { console.log('Using DATABASE_URL.'); process.exit(0) }
const bin = ['/opt/homebrew/opt/postgresql@16/bin/', '/opt/homebrew/opt/postgresql@17/bin/', '/usr/local/opt/postgresql@16/bin/', '/usr/lib/postgresql/16/bin/', ''].find(b => { try { execFileSync(b + 'pg_ctl', ['--version'], { stdio: 'ignore' }); return true } catch { return false } })
if (bin === undefined) { console.error('PostgreSQL 16 or newer is needed. Install it, or set DATABASE_URL.'); process.exit(1) }
const up = () => { try { execFileSync(bin + 'pg_ctl', ['status', '-D', data], { stdio: 'ignore' }); return true } catch { return false } }
if (process.argv[2] === 'stop') { if (up()) execFileSync(bin + 'pg_ctl', ['stop', '-D', data, '-m', 'fast'], { stdio: 'inherit' }) }
else {
  mkdirSync(root, { recursive: true, mode: 0o700 })
  if (!existsSync(data)) execFileSync(bin + 'initdb', ['-D', data, '-U', 'thirdturn', '-A', 'trust', '-E', 'UTF8', '--no-locale'], { stdio: 'ignore' })
  if (!up()) execFileSync(bin + 'pg_ctl', ['start', '-w', '-D', data, '-l', root + 'pg.log', '-o', `-c listen_addresses='' -c port=5544 -c unix_socket_directories='${root}' -c unix_socket_permissions=0700`], { stdio: 'ignore' })
  for (const db of ['thirdturn', 'thirdturn_test']) try { execFileSync(bin + 'createdb', ['-h', root, '-p', '5544', '-U', 'thirdturn', db], { stdio: 'ignore' }) } catch { /* It exists. */ }
  console.log('Database ready.')
}
