// The only door to the supplied engineering kit and to Open Slots (MIT, (c) 2026 ThirdTurn contributors). Both are imported
// unmodified. The package in ThirdTurn-Open-Slots is the one in use, and a test keeps the kit's own copy identical to it.
// @ts-ignore plain JavaScript module
import * as cascade from '../../../ThirdTurn-Engineering-Kit/engine/cascade.mjs'
import * as openSlots from '../../../ThirdTurn-Open-Slots/open-slots.mjs'

export type Person = 'Mina' | 'Bilal' | 'Jo' | 'Noor'
export type Mode = 'direct' | 'greedy' | 'search'
export interface Hop { person: Person; from: string; to: string }
export interface Solution { slots: number[]; open: number; route: Hop[]; earlier: number; waitDays: number }
export interface EdgeInput {
  arrive?: number; pickup?: number; finish?: number; declines?: Person[]
  interpreter14?: boolean; interpreter21?: boolean; imaging7?: boolean; current?: boolean; eligible?: boolean
}
export const days: string[] = cascade.days
export const names: Person[] = cascade.names
export const edgesFor: (i?: EdgeInput) => number[][] = cascade.edgesFor
export const solve: (edges: number[][], mode?: Mode, rank?: number[]) => Solution = cascade.solve
export const smallestShift: (base?: EdgeInput, target?: number) => { delta: number; arrive: number; result: Solution } | null = cascade.smallestShift
export const planChain = openSlots.planChain
