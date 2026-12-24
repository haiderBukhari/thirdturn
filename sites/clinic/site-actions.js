// The clinic's four read tools. Each runs the same function as the button on the Agents screen, on a fresh copy of the room.
// Nothing here can change a booking, and no staff action is registered.
const none = { type: 'object', properties: {}, additionalProperties: false }
const reads = {
  read_case: 'Read the open date, the public reference to give partners, the current step, the revision and what is in the way. Call it first in every turn.',
  check_plans: 'Read the best plan on the clinic’s current verified facts, calculated by two solvers that must agree: who could move, to which date, the days gained, and whether it is proposed or confirmed.',
  find_shift: 'Find the smallest earlier arrival, from 0 to 30 minutes, that helps the most people.',
  read_receipt: 'Read whether staff confirmed a change, with its operation and revision. Safe to repeat.'
}
export function registerActions(actions) {
  for (const [name, description] of Object.entries(reads)) actions.register({ name, description, effect: 'read', inputSchema: none, execute: async () => {
    const page = globalThis.thirdturn
    return page ? page.read(name) : { ok: false, reason: 'The clinic page is still opening. Try again in a moment.' }
  } })
}
