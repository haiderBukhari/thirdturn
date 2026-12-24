import { readFileSync } from 'node:fs'
const html = readFileSync(new URL('./shared/opening.html', import.meta.url), 'utf8').trim()
/** Every page starts with the same waiting screen. It shows for as long as #root is empty. */
export const opening = { name: 'opening', transformIndexHtml: { order: 'pre', handler: page => page.replace('<!--opening-->', () => html) } }
