// Takes the submission screenshots from the running system. Synthetic data only.
import { click, desk, heading, open, origins, pair, person } from './helpers.mjs'
const sys = await open(), errors = [], out = new URL('../submission/screenshots/', import.meta.url).pathname
const staff = await person(sys.browser, errors, { width: 1440, height: 900 }, { deviceScaleFactor: 2 }), phone = await person(sys.browser, errors, { width: 390, height: 844 }, { deviceScaleFactor: 2 })
const shot = async (page, name) => { await page.waitForTimeout(1300); await page.screenshot({ path: `${out}${name}.png` }) }
await staff.goto(origins.clinic); await click(staff, 'ten'); await staff.locator('.outcome', { hasText: 'four people' }).waitFor(); await shot(staff, '0-homepage'); await click(staff, 'launch', 'story-4'); await shot(staff, '6-the-story'); await click(staff, 'story-guide'); await heading(staff, 'January 7 is open'); await shot(staff, '1-blocked')
await click(staff, 'find', 'review'); await shot(staff, '2-permission'); await click(staff, 'allow')
await pair(staff, phone); await click(phone, 'offer-530'); await heading(staff, 'Four people'); await shot(phone, '3-dispatcher-phone')
await click(staff, 'open-Bilal', 'decline', 'back-desk'); await heading(staff, 'Bilal stays put'); await shot(staff, '4-after-a-refusal')
for (const n of ['Mina', 'Jo', 'Noor']) { await click(staff, 'open-' + n, 'accept'); await heading(staff, 'You said yes'); await click(staff, 'back-desk') }
await click(staff, 'confirm'); await heading(staff, 'Three people. Twenty-eight fewer days'); await shot(staff, '5-receipt')
await click(phone, 'withdraw', 'withdraw-yes'); await staff.locator('#rebook, #handled').first().waitFor(); await shot(staff, '9-ride-withdrawn'); await click(staff, 'mode-split'); await shot(staff, '10-what-really-ran'); await click(staff, 'mode-clinic', 'advanced')
await click(staff, 'view-sameday'); await click(staff, 'sd-pick-paid').catch(() => {}); await shot(staff, '7-same-day'); await click(staff, 'view-region'); await shot(staff, '8-outage-drill')
await staff.goto(origins.clinic + '/open-slots'); await staff.locator('.os-result').waitFor(); await shot(staff, '11-open-slots')
console.log('12 screenshots, page errors:', errors.length); await sys.close()
