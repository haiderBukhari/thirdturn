// The clinic's own tools for its agents. Each runs the same function as the button on the Agents screen, on a fresh copy of the room.
// Eight only read or calculate. One opens a screen. Nothing here can change a booking, and no staff action is registered.
const object = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const time = description => ({ type: 'string', minLength: 4, maxLength: 5, description })
const yes = description => ({ type: 'boolean', description })
const tools = {
  read_case: ['Read the open date, the public reference to give partners, the current step, the revision and what is in the way. Call it first in every turn.'],
  check_plans: ['Read the best plan on the clinic’s current verified facts, calculated by two solvers that must agree: who could move, to which date, the days gained, and whether it is proposed or confirmed.'],
  find_shift: ['Find the smallest earlier arrival, from 0 to 30 minutes, that helps the most people.'],
  try_idea: ['Work out a what-if on a copy of the case. Give only what the visitor wants to change; everything else stays as it is. It answers who could move then, compared with now. Nothing is saved, sent or booked.', object({
    arrive_at: time('The ride’s new arrival time, such as 08:45. The usual arrival is 09:00.'), minutes_earlier: { type: 'integer', minimum: 0, maximum: 120, description: 'Instead of arrive_at: minutes before the usual 09:00 arrival.' },
    says_no: { type: 'array', minItems: 1, maxItems: 4, items: { type: 'string', enum: ['Mina', 'Bilal', 'Jo', 'Noor'] }, description: 'People who would keep their current date.' },
    scanner_free: yes('Whether the January 7 scanner is free.'), interpreter_january_14: yes('Whether an interpreter is free on January 14.'), interpreter_january_21: yes('Whether an interpreter is free on January 21.'), last_visit_ends: time('When Mina’s last visit would end, such as 12:30. The usual end is 12:00.') })],
  suggest_ideas: ['Read up to four useful next ideas for the case as it stands now, each with its worked-out effect and what it needs. Use it for ideas, options, risks and ways to do better.'],
  read_person: ['Read one patient’s booking, the earlier dates that fit, what they answered, and what happens if they say no. Clinic only: never pass any of it to a partner.', object({ person: { type: 'string', enum: ['Mina', 'Bilal', 'Jo', 'Noor'] } }, ['person'])],
  read_history: ['Read the last ten things that happened in this case: who did what, who allowed it and what came of it.'],
  read_receipt: ['Read whether staff confirmed a change, with its operation and revision. Safe to repeat.'],
  open_screen: ['Open a screen of this app for the visitor, or outline the button to press next (next_button). Use it only when the visitor asks to see, open or go somewhere, or asks where a button is. It changes what is on the screen and nothing else.', object({ screen: { type: 'string', enum: ['openings', 'people', 'partners', 'activity', 'sameday', 'region', 'agents', 'testing', 'reports', 'next_button'],
    description: 'openings: the January 7 plan. people: the four patients. partners: the ride, imaging and interpreter desks. activity: everything that happened. sameday: a second case, running late today. region: an outage drill across clinics. agents: each agent and its tools. testing: ready-made scenarios. reports: results.' } }, ['screen'])]
}
export function registerActions(actions) {
  for (const [name, [description, inputSchema = object()]] of Object.entries(tools)) actions.register({ name, description, effect: 'read', inputSchema, execute: async input => {
    const page = globalThis.thirdturn
    return page ? page.read(name, input) : { ok: false, reason: 'The clinic page is still opening. Try again in a moment.' }
  } })
}
