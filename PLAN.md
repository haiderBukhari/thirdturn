# ThirdTurn build plan

Target submission January 8, 2027. Official deadline January 11, 2027, 16:00 UTC (9 pm Pakistan time).

## Design direction: a quiet operations console

Replaced the teal, cream and lime direction on December 24 at the owner's request. The homepage, dashboard and call panel were redesigned the same day.

| Decision | What it means on screen |
| --- | --- |
| Quiet everywhere, so the opening stands out | Cool neutrals, ink text, hairlines. Cobalt marks the opening, moved dates and the next action. |
| One product frame | Sidebar, top bar, work area, decision panel. Details and actions always live in the right panel. |
| The schedule is the picture | One lane per person, one column per Thursday. The original booking stays visible as a dashed outline. |
| One minute must be visible | 31 bars from 08:30 to 09:00, one per arrival minute, with the 08:50 check-in time marked. |
| Things move only when something really moved | Motion slides dates in chain order, 420 ms each and 110 ms apart. Numbers never count up. Reduce Motion jumps to the result. |
| Patients get their own page | No sidebar, no other names, two clear answers. |
| Two experiences | The homepage at `/` tells the story with the real scheduling code. The application is at `/app`. |
| Type | Mona Sans for headlines and Geist for everything else, embedded so the page works offline. |

Accessibility rules: status always has words as well as color, one live announcement per change, every action works by keyboard, layouts hold from 390 px to 1,440 px.

## Architecture

```text
packages/domain/     rules, two solvers, room reducer, read tools. Shared by the demo and the server
packages/ui/         shared components and styles
apps/clinic/         clinic screens, private patient page, offline demo
apps/partner/        one small app, stamped for mobility, imaging and language
services/            the four sites, the key-holding AI and voice routes, on PostgreSQL. One Vercel Function online
sites/               agent instructions, site actions and links for each published network
db/                  one schema and one database role per site
vendor/agentic-web/  official runtime and checker, unmodified, pinned
e2e/                 tests in real Chrome
```

The dispatcher writes provider-owned state. The clinic can only read it after consent. It reads through the published action bridge, then checks the version at the source before using it.

## Milestones

| # | Milestone | Exit test | Status |
| --- | --- | --- | --- |
| 1 | Interactive Artifact | All 12 scenario rows and the consent, vote and receipt checks pass. Full story clicked through in a browser. | Done |
| 2 | Clinic on the official runtime | `agent-manifest.json`, resolved network JSON, the functions in `tools.ts` as registered actions. `check_site.mjs` run and its report saved. | Done, online |
| 3 | Mobility site on a second origin | The clinic shows 08:51, then 08:50, read through the published partner network. A denied consent causes no request at all. | Done, online |
| 4 | Real phone handoff | One-time expiring invite, QR plus short code, event stream used only as a hint to re-read. | Done, real phone not tried |
| 5 | PostgreSQL rooms | Role-scoped sessions, atomic commit, idempotent operations. Two racing staff confirmations yield one receipt. | Done |
| 6 | Imaging and language sites | Removing January 14 coverage after Bilal declines leaves only Mina able to move. | Done, online |
| 7 | Live Otari run | Your own account, a redacted trace, one genuine difficulty noted. | Done, also on the public address. Save a trace from your Otari account |
| 7b | Server keys, live calls, Vercel and Neon | Visitors need no key. A spoken question gets a spoken answer. The bundled function passes the full story. | Done, online at thirdturn.vercel.app |
| 8 | Open Slots public release | Link opens signed out, tests run from a fresh download. | Public in the repository, and passes from a fresh copy. No version tag |
| 9 | Freeze, record, submit | Conformance against the deployed URL, 110-second video in your voice, clean-profile rehearsal. | Conformance passes on the public sites. Recording and submission need you |

Cut in this order if time slips: regional stress test, same-day paid ride, extra report views. Never cut the partner read, the refusal or the receipt.

## Reference versions

- `cognizant-ai-labs/agentic-web` at `287d599e180256b79786e30e5a435ef6de88050e` (December 23, 2026). Re-check before submission.
