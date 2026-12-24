// Synthetic data. Replace this file with real adapters; the domain logic does not know it is fictional.
import type { Person } from './kit.ts'

export const CLOCK_START = Date.parse('2027-01-04T15:00:00Z') // 10:00 in Toronto
export const OFFER_LIFETIME = 10 * 60_000
export const USUAL_ARRIVAL = 540 // 09:00
export const CUTOFF = 530 // 08:50, ten minutes before the 09:00 scan
/** What the imaging desk charges the clinic for its second scanner. Invented, like every other number here. */
export const BACKUP_FEE_CENTS = 1800
export const cad = (cents: number) => `CAD ${cents / 100}`
export const DAY_OFFSETS = [0, 7, 14, 21, 28]

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', month: 'short', day: 'numeric' })
export const dateLabel = (iso: string) => fmt.format(new Date(iso + 'T00:00:00Z')).replace('.', '')
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const clockLabel = (ms: number) => clock.format(ms)

export interface Facts {
  scanner7: boolean; clearance: boolean; interpreter14: boolean; interpreter21: boolean
  finish: number; pickup: number
  /** An existing booking whose own service failed. Goes to staff review, outside the optional chain. */
  interrupted: Person | null
}
export const FACTS: Facts = {
  scanner7: true, clearance: true, interpreter14: true, interpreter21: true, finish: 720, pickup: 750, interrupted: null
}

export const people: Record<Person, { why: string; travel: string; support: string }> = {
  Mina: { why: 'The only person cleared for January 7. Needs the accessible ride.', travel: 'Accessible shuttle to the clinic, ride home at 12:30', support: 'None needed' },
  Bilal: { why: 'Can come from January 14.', travel: 'Your travel stays the same', support: 'None needed' },
  Jo: { why: 'Needs an interpreter on the day itself.', travel: 'Your travel stays the same', support: 'Interpreter available on this date' },
  Noor: { why: 'Caregiver is free on these dates.', travel: 'Your travel stays the same', support: 'Caregiver available on this date' }
}

/** contracts/ride-request.schema.json */
export const rideRequest = {
  version: 1, scenario: 'DEMO_A7', serviceDate: '2027-01-07', zone: 'America/Toronto', from: 'ZONE_A', to: 'STOP_C',
  arriveBy: '08:50', returnFrom: '12:15', accessible: true, maxFareCADCents: 0
} as const
/** contracts/ride-quote.schema.json */
export interface RideQuote {
  version: 1; scenario: string; serviceDate: string; zone: string; offerId: string; revision: number
  arrive: string; pickup: string; accessible: boolean; fareCADCents: number; expiresAt: string
}
export const makeQuote = (revision: number, arrive: number, pickup: number, now: number): RideQuote => ({
  version: 1, scenario: 'DEMO_A7', serviceDate: '2027-01-07', zone: 'America/Toronto', offerId: 'Q7', revision,
  arrive: hhmm(arrive), pickup: hhmm(pickup), accessible: true, fareCADCents: 0,
  expiresAt: new Date(now + OFFER_LIFETIME).toISOString()
})
