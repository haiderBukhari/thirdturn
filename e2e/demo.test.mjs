import assert from 'node:assert/strict'
import { after, before, describe, it as test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { click, desk, heading, open, origins, person } from './helpers.mjs'

let sys; const errors = []
before(async () => { sys = await open() }); after(async () => { await sys.close() })
describe('demo file and phone code', { concurrency: 2 }, () => {
test('the offline file tells the same story with no network at all', { timeout: 40_000 }, async () => {
  const p = await person(sys.browser, errors), requests = []
  await p.context().setOffline(true)
  p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()) })
  await p.goto('file://' + fileURLToPath(new URL('../apps/clinic/dist/index.html', import.meta.url)))
  await heading(p, 'What could ten minutes change?'); await click(p, 'ten'); await p.locator('.outcome', { hasText: 'four people can come sooner' }).waitFor(); await click(p, 'launch', 'story-skip')
  await click(p, 'find', 'review', 'allow', 'offer-531'); await heading(p, 'One minute late')
  await click(p, 'offer-530'); await heading(p, 'Four people')
  await click(p, 'open-Bilal', 'decline', 'back-desk')
  for (const n of ['Mina', 'Jo', 'Noor']) await click(p, 'open-' + n, 'accept', 'back-desk')
  await click(p, 'confirm'); await heading(p, 'Three people. Twenty-eight fewer days')
  await click(p, 'view-testing'); await heading(p, '22 of 22 checks pass')
  assert.equal(await p.locator('#ask, #assistant').count(), 0); assert.deepEqual([requests, errors], [[], []])
})
test('the QR code holds the dispatcher’s one-time address', { timeout: 40_000 }, async t => {
  const p = await person(sys.browser, errors), address = `${origins.mobility}/join#one-time-value-for-this-test`
  // Offers a phone address without opening this computer to the network.
  await p.route('**/api/invite', r => r.fulfill({ json: { url: address, phoneUrl: address, joinAt: origins.mobility + '/join', code: 'ABCD2345', expiresAt: new Date(Date.now() + 120_000).toISOString() } }))
  await p.goto(origins.clinic + '/app'); await heading(p, 'January 7 is open'); await desk(p); await click(p, 'make-code'); await p.locator('.qr svg').waitFor()
  const read = await p.evaluate(async () => {
    if (!('BarcodeDetector' in window)) return null
    const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(document.querySelector('.qr svg').outerHTML.replace('<svg', '<svg width="600" height="600"')); await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: 600, height: 600 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 600); g.drawImage(img, 0, 0, 600, 600)
    return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(c))[0]?.rawValue
  })
  if (read === null) return t.skip('This Chrome has no QR reader')
  assert.equal(read, address)
})
})
