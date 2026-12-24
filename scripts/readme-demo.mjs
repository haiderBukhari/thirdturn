// Records the guided demo playing itself, from the offline build, as the README's animation. Needs ffmpeg. Run: node scripts/readme-demo.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
const root = new URL('../', import.meta.url).pathname, dir = mkdtempSync(tmpdir() + '/tt-demo-'), out = root + 'docs/images/demo.gif', speed = 2.6
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 1200, height: 750 } })
await page.goto(`file://${root}apps/clinic/dist/index.html#/openings`); await page.click('#story-play, #guide-play').catch(() => page.click('#guide-play'))
const cdp = await page.context().newCDPSession(page), frames = []
cdp.on('Page.screencastFrame', f => { frames.push([f.metadata.timestamp, Buffer.from(f.data, 'base64')]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1200, maxHeight: 750 })
await page.locator('#guide-again').waitFor({ timeout: 150_000 }); await page.waitForTimeout(2500); await cdp.send('Page.stopScreencast'); await browser.close()
const list = frames.map(([at, data], i) => { writeFileSync(`${dir}/${i}.jpg`, data); return `file '${i}.jpg'\nduration ${Math.max(.001, ((frames[i + 1]?.[0] ?? at + 6) - at) / speed).toFixed(4)}` })
writeFileSync(`${dir}/list.txt`, list.join('\n') + `\nfile '${frames.length - 1}.jpg'\n`)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=8,scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out])
rmSync(dir, { recursive: true }); console.log(`${frames.length} frames, ${((frames.at(-1)[0] - frames[0][0]) / speed).toFixed(0)} s`)
