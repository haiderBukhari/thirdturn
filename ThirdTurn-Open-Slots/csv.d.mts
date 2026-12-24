import type { Input } from './open-slots.mjs'
export interface Table {
  /** Ready for `planChain`. */
  input: Required<Input>
  /** The date of each slot, such as `2027-01-07`. */
  dates: string[]
  /** What each row was called. The empty date has an empty label. */
  labels: string[]
}
/** Reads `date,label,earlier,declined`. Throws TypeError that names the line. */
export function parseCsv(text: string): Table
