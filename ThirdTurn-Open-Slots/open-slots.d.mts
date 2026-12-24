/** One empty date, then dates that each have exactly one occupant. */
export interface Input {
  /** Whole day offsets, strictly increasing. `days[0]` is the empty date. 2 to 5,001 of them. */
  days: number[]
  /** One row for each occupied date, in order. Row `i - 1` lists the earlier slots that occupant `i` may take. */
  earlier: number[][]
  /** Occupants who said no, by slot number. They keep their date. */
  declined?: number[]
}
export interface Move {
  /** The slot this occupant leaves, which is also the occupant's number. */
  from: number
  /** The earlier slot they would take. */
  to: number
  daysEarlier: number
}
export interface Proposal {
  /** How many people would come earlier. */
  count: number
  /** Days gained by everyone together. */
  daysEarlier: number
  /** The slot left empty at the end. */
  open: number
  /** In order: each move frees the slot the next one takes. */
  moves: Move[]
}
/** Finds the chain that helps the most people, then the one that gains the most days. Throws TypeError on input it cannot trust. */
export function planChain(input: Input): Proposal
