# ThirdTurn Open Slots

A dependency-free JavaScript library for the browser and Node.js. Given one cancellation and a set of permitted earlier dates, find the chain that helps the most people. The caller supplies eligibility, timing, accessibility and permission rules. No names, API keys or network access are required.

**[Try it in your browser](https://thirdturn.vercel.app/open-slots)** · [API](API.md) · [Example tables](examples)

## Try it

Run from this directory with Node.js 22 or later.

```sh
node examples.mjs
node --test
node bench.mjs
```

## Use it in another project

```js
import { planChain } from './open-slots.mjs'
const proposal = planChain({
  days: [0, 7, 14, 21, 28],
  earlier: [[0], [1], [1, 2], [2, 3]],
  declined: [2]
})
console.log(proposal.count, proposal.daysEarlier, proposal.open) // 3 28 4
```

The first date is empty. Each later date has exactly one occupant. Slots use zero-based indices. In the example, occupant 1 is booked on day 7. The first row [0] says that occupant 1 could take slot 0. Occupant 2 declines, so the search leaves their day 14 booking alone. Occupant 3 can move to either slot 1 or 2. The proposed moves are 1 to 0, 3 to 1, then 4 to 3. Each move exposes the next vacancy.

To start from a spreadsheet, save it as CSV and use `parseCsv`, described in [API.md](API.md).

See examples.mjs for a workshop repair queue and university interview dates as well as the clinic. Dates are strictly increasing integer day offsets, with one slot per date and a maximum of 5,000 occupied dates per call. Use individual calendars for separate capacity pools. Do not treat independent pools as independent if they share resources.

## How it works

Every legal move releases a later slot. This creates an acyclic graph. Plan from the last possible vacancy backwards. Prefer more people moved earlier, then the greatest sum of days gained. With one starting vacancy, total days gained equals the gap between first and last vacant dates. On a remaining tie use the smaller next original slot index. The planning pass takes O(V + E) time for V dates and E allowed options. The input and the returned moves stay on the caller's device when used locally.

## Safety and limits

The output is only a proposal. Do not send offers or move records without authorization, current availability and staff-defined policy. Do not use the result to assign medical priority. This model does not solve multiple simultaneous vacancies, interdependent resources, displacements to later dates, or binding queue priority. The caller must filter choices first. Passing a list of approved options never substitutes for final agreement.

## Verification

The suite checks 1,024 four-person graphs with 16 sets of declined slots each against a separate assignment enumeration. It also exercises irregular dates, invalid inputs and a 5,000-link synthetic chain. The CSV reader has its own tests for wrong dates, later dates, repeated dates and open quotes. These are software tests, not real service outcomes.

MIT license. See LICENSE.
