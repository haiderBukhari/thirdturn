import { randomBytes } from 'node:crypto'
import { networkInterfaces } from 'node:os'

export type Site = 'clinic' | 'mobility' | 'imaging' | 'language'
export type PartnerSite = Exclude<Site, 'clinic'>
export const sites: Site[] = ['clinic', 'mobility', 'imaging', 'language']
const env = process.env
/** The canonical public origin of each site. Hostnames differ locally because the official runtime keeps a saved key in a cookie per loopback host. */
export const origins: Record<Site, string> = {
  clinic: env.CLINIC_ORIGIN ?? 'http://127.0.0.1:8180', mobility: env.MOBILITY_ORIGIN ?? 'http://localhost:8181',
  imaging: env.IMAGING_ORIGIN ?? 'http://[::1]:8183', language: env.LANGUAGE_ORIGIN ?? 'http://[::1]:8184'
}
/** The one model the site pays for. Every published network names it. */
export const MODEL = 'google/gemini-2.5-flash' // Compared on eight real questions on December 24: every answer right, in 3 to 6 seconds. Slower models think for up to 20.
export const networkOf: Record<Site, string> = { clinic: 'clinic', mobility: 'ride_agent', imaging: 'scan_agent', language: 'language_agent' }
export const toolOf: Record<PartnerSite, string> = { mobility: 'read_ride_offer', imaging: 'read_scan_window', language: 'read_coverage' }
export const secure = origins.clinic.startsWith('https:')
/** Signs calls between the four services. Set TT_SECRET when they run as separate processes. */
export const secret = env.TT_SECRET ?? randomBytes(32).toString('hex')
export const inviteLifetime = Number(env.INVITE_SECONDS ?? 120) * 1000
export const offerLifetime = Number(env.OFFER_SECONDS ?? 600) * 1000
export const roomLifetime = 24 * 3600_000
/** With --phone, the mobility site also listens on this computer's own network address, so a phone on the same Wi-Fi can open it. */
export const phoneOrigin = (() => {
  if (!process.argv.includes('--phone')) return secure ? origins.mobility : null
  const lan = Object.values(networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal)
  return lan ? `http://${lan.address}:${new URL(origins.mobility).port}` : null
})()
if (secure && !env.TT_SECRET) throw new Error('Set TT_SECRET when serving over https.')
