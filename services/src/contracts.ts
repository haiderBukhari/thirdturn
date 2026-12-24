// The five application contracts from the engineering kit, validated with format assertions on.
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const ajv = new Ajv2020({ allErrors: false, strict: false })
;(addFormats as unknown as (a: Ajv2020) => void)(ajv)
const load = (name: string) => ajv.compile(JSON.parse(readFileSync(new URL(`../../ThirdTurn-Engineering-Kit/contracts/${name}.schema.json`, import.meta.url), 'utf8')))
export const contracts = { rideRequest: load('ride-request'), rideQuote: load('ride-quote'), imaging: load('imaging-window'), coverage: load('coverage'), decision: load('decision') }
export interface Scan { version: 1; scenario: string; serviceDate: string; zone: string; windowId: string; revision: number; available: boolean; classCode: string; start: string; durationMin: number; expiresAt: string }
export interface Coverage { version: 1; scenario: string; serviceDate: string; zone: string; coverageId: string; revision: number; language: string; available: boolean; start: string; end: string; expiresAt: string }
