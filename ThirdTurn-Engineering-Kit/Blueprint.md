# ThirdTurn | Ten minutes earlier

Prepared for Haider Bukhari, 24 December 2026.

An eye clinic asks which small change would bring entire visits forward. Four synthetic appointments can each move one week earlier if one shuttle arrives ten minutes sooner.

The kit includes a local scheduling experiment, Otari browser harness and standalone community library. The full sites, live account verification, public release and mobile handoff are pending.

## 03  Who never receives an offer?

Start with a patient navigator at a specialty eye clinic. Their job is to fill a cancellation without separating a scan from the appointment that depends on it.

### One empty chair can be useless

Mina has arranged a scan, a specialist visit and accessible transport for the same day. A four-week wait is frustrating, but a text offering just the doctor’s slot gives her no usable answer. Someone still has to line up the scan, arrival, return and support.

| Evidence | What it supports |
| --- | --- |
| 8 of 10 systems | A 2026 JMIR study selected ten US systems with high automated waitlist fill rates from 90 reporting usage. Eight excluded linked appointments from automated offers. See Table 3. |
| 36 days | The selected systems reported this median improvement for accepted offers. No improvement was measured here for excluded patients. Do not put 36 days on our impact counter. |
| 52 of 130 referrals | Transportation was a reason for 52 referrals to a navigator at one academic eye practice. These were people referred for help. The denominator excludes other patients. |
| Variable duration | Toronto Western Hospital advises that retina appointments can take one to four hours. Require an explicit late-finish estimate before calling any ride home feasible. |

### The question to validate

Would a scheduler trust one view that shows the complete day, identifies an exact missing condition and keeps existing appointments intact? Test this before designing a regional marketplace. The evidence supports a coordination problem. Patient willingness to exchange times remains an open question.

### First buyer, user and outcome

The clinic access manager sponsors the pilot. The navigator runs it. A patient gets one complete, optional offer with a clear way to keep their current date. Count complete offers, refusals respected and staff minutes spent.

Sources  [JMIR study](https://www.jmir.org/2026/1/e90091/) · [Eye care study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10804762/) · [UHN](https://www.uhn.ca/Krembil/Clinics/Retina_Clinic)

## 04  Where ThirdTurn can stand out

Other teams already show cross-site calls, optimization and hospital workflows. The memorable contribution is finding the smallest practical request that changes what a whole group can do.

| Reference | Publicly described capability | Our design response |
| --- | --- | --- |
| NextPatient and Ride Health | Linked appointment rules and multi-part transport are commercial capabilities. | Show what a scheduling team can do after the first offer fails. |
| DENTRA | Dental availability across sites, permission checks and a waitlist. | Move a linked visit and calculate what the released date unlocks. |
| Overlap | Separate calendars answer whether specific times work. | Ask providers for narrow, time-bound facts. Keep the full schedule local. |
| Enque | A browser-based queue and batch scheduling engine. | Compare a single offer, repeated matching and a complete chain on identical inputs. |
| FairRelay | Its directory entry describes fair allocation and comparisons with greedy methods. | Expose when our preferred objective loses on a second metric. Let the judge change the outcome. |
| PlateletFlow | Hospital inventory and human-approved transfers. | Make the consequence of one human refusal visible across independent services. |

### The community tool

Publish ThirdTurn Open Slots, the included library for finding a chain of earlier dates. It accepts permitted moves and refusals. The clinic app adds the arrival constraint and uses Otari to route the question. See pages 31–32.

### The test for originality

Let a new transport service supply a different answer through the same contract. Show a different valid schedule without editing the solver. These comparisons use published descriptions. They establish useful precedents, not an exhaustive novelty search.

Sources  [Directory](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md) · [Other projects](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md) · [DENTRA](https://devpost.com/software/dentra-opencare-network) · [NextPatient](https://www.nextpatient.co/solutions/voice-and-chat-ai) · [Ride Health](https://www.ridehealth.com/platform)

## 05  One calendar everyone can understand

Use one shared fixture for code, screenshots, narration and tests. The scenario starts January 4, 2027 in Toronto. The clinic has already cleared the listed alternatives for this fictional group.

### One row means an entire visit

Each Thursday has capacity for one scan plus one consultation. A patient has cancelled January 7. Every other row is occupied. Each person can keep their own booking, and the clinic treats all four as equally eligible for these particular dates.

| Person | Booked | Earlier options | Why that window is limited |
| --- | --- | --- | --- |
| Mina | Jan 14 | Jan 7 | Only January 7 needs a new accessible ride. She is the only patient cleared for that date. |
| Bilal | Jan 21 | Jan 14 | Available from January 14. Can decline without explanation. |
| Jo | Jan 28 | Jan 14 or 21 | Needs language support on the proposed day. Check coverage separately for each date. |
| Noor | Feb 4 | Jan 21 or 28 | A caregiver is available on those dates. The clinic has verified that condition in the fixture. |

**Fictional local timing rules    /    America/Toronto**

```text
08:50     Latest arrival for a 09:00 scan, including check-in
09:20     Scan ends after 20 minutes
09:50     Results and transfer ready after 30 minutes
10:50     Check-in deadline for 11:00 specialist visit
12:15     Ready after a noon finish and a 15-minute buffer
12:30     Accessible return ride
```

### The one missing condition

The usual shuttle reaches the clinic at 09:00. Nobody else can take January 7. A 9-minute improvement still fails. An approved 10-minute change makes the first move possible. The scan and travel assumptions are fictional and configurable.

Sources  [JMIR study](https://www.jmir.org/2026/1/e90091/) · [UHN](https://www.uhn.ca/Krembil/Clinics/Retina_Clinic)

## 06  The hardest button is “Decline”

At 08:50, Mina, Bilal, Jo and Noor could each move one week earlier. Now let Bilal refuse. The browser must find the best remaining proposal without asking him again.

> The open date moves from January 7 to February 4. Mina takes January 7, Bilal keeps January 21, Jo takes January 14 and Noor takes January 28.

### How to read the lines

The dashed line tracks the opening. Bilal stays on January 21. Jo is also eligible for January 14 and can use the week Mina releases. Noor can then take January 28. The last vacancy moves to February 4.

| Scenario | Earlier | Total days | Remaining opening |
| --- | --- | --- | --- |
| Shuttle at 08:51 | 0 | 0 | Jan 7 |
| Shuttle at 08:50 | 4 | 28 | Feb 4 |
| Bilal declines | 3 | 28 | Feb 4 |
| Jo declines | 3 | 28 | Feb 4 |
| Noor declines | 3 | 21 | Jan 28 |
| Mina declines | 0 | 0 | Jan 7 |

### Why the total stays the same when Bilal declines

The three gains are 7, 14 and 7 days. No visit capacity was created. All numbers describe proposed dates in a synthetic case. The clinic still needs everyone’s approval.

Sources  [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq)

## 07  What if the problem is within one day?

Keep the original ThirdTurn scenario as a second, distinct test. Here Mina is booked for February 4. Her January 7 specialist opening is usable only if the clinic can arrange a scan that morning. No dates from this exercise enter the weekly benchmark.

| Time | Current | Usual shuttle | Earlier paid ride |
| --- | --- | --- | --- |
| 09:00 scan | Open | Bilal | Mina |
| 09:30 scan | Bilal | Jo | Bilal |
| 10:00 scan | Jo | Mina | Jo |
| 11:00 specialist | Open | Mina | Mina |
| Other people moved | 0 | 2 | 0 |
| Mina’s fare | — | CAD 0 | CAD 18 |

### How the free option works

The regular shuttle arrives at 09:45. The scan desk needs 10 minutes for check-in, so 10:00 works. A 20-minute scan and 30 minutes for results and transfer put Mina at the specialist desk at 10:50. Both volunteers and the interpreter are required.

### How refusal changes the question

If Jo declines, Bilal could still release 09:30. The latest possible arrival becomes 09:20. Arriving by 08:50 works without moving anyone. A provider offers 08:45 for CAD 18. Ask Mina whether she wants that option. Never assume willingness to spend.

### Prove the guardrails

Change arrival to 09:21 after Jo declines. No option fits. Set the budget to zero and reject the paid ride. Move the latest finish to 13:00 and reject either 12:30 pickup. Keep February 4 in all three cases.

### When to use this version

Use it for explaining cost and disruption to a navigator. Use the weekly version for the main recording. The existing offline lab covers this separate case. The new engine focuses on the weekly chain.

Sources  [JMIR study](https://www.jmir.org/2026/1/e90091/)

## 08  Six views on one working product

Build the clinic desk first. The patient, dispatcher and reviewer each need a smaller view into the same proposal revision. Give judges a seeded room and a visible way to switch roles.

| View | What the visitor can do | What proves it works |
| --- | --- | --- |
| Clinic desk | Open the January 7 cancellation, check eligibility and ask for a complete plan. | Both the button and assistant read the same versioned clinic state. |
| Patient portal | Compare current date, proposal, travel and cost. Accept, decline or correct a constraint. | A refusal removes only that patient’s move. The reason stays private. |
| Partner desk | A dispatcher sees timing, zones and service type. Confirm a new offer or say unavailable. | The clinic receives a new revision and rechecks feasibility. |
| Simulation lab | Change one fact at a time. Replay an outage, delayed return or refusal. | The same saved input gives the same assignments and limiting conditions. |
| Agent activity | Expand an event to see actor, destination, allowed fields, result, revision and expiry. | A declined contact has zero partner requests. No raw credentials appear. |
| Impact report | Compare the three scheduling policies, consent count, delays and total waiting days. | Every number links to the corresponding input and deterministic calculation. |

### What goes where

The dashboard, activity log, simulator and comparison report can be tabs in the same clinic app. Host mobility separately. Imaging and interpreter sites can each be one compact page with a public schedule and assistant.

### A patient never sees the full chain

The patient view says “Your appointment is still booked for January 21.” Other names, support needs, vote counts and explanations about who prevented a move stay out of this view. One person should never feel responsible for other patients’ care.

Sources  [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## 09  Show the reason, then the action

The first screen should explain the problem before anyone opens a chat. Keep the assistant visible. A reviewer can ask a new question or use exactly the same tools through the interface.

> Desk prototype at revision R7. Jan 7, 09:00 scan, 11:00 specialist. Status shows staff clearance, scan available, arrival 10 minutes too late and return fits. Show “Review request to dispatcher” with 0 bookings changed.

### First useful input

“Who can use Thursday if we keep everyone’s current booking until they agree?” Read the fixture through the site action. Explain the missed cutoff. Show one recommended request and whether it is hypothetical, provider-verified or approved.

### After a provider responds

Replace the failed check with a quote ID, timestamp and countdown. Display a before-and-after list plus a plain-language status such as “Four earlier visits possible. Waiting for four people.” Link each change to evidence available to that role.

### Interaction details

Show times in the clinic zone. Announce status updates once. Pair color with text. Respect reduced motion. A user must be able to decline by keyboard. Test at 360 px and 1,440 px. Use explicit labels on the chat field and send button.

Sources  [Checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## 10  The judge becomes the dispatcher

A QR code opens a purpose-built mobile view at the mobility provider. The judge changes the actual synthetic offer. The clinic’s page must get the answer from that provider again.

| Step | Behaviour to implement |
| --- | --- |
| 1  Pair | The clinic asks permission to open the dispatch handoff. The provider creates a single-use invitation scoped to one synthetic scenario. Display a QR and an equivalent short-code flow. Keep patient data and API keys out of both. |
| 2  Join | The phone exchanges the invitation for a provider session. Bind it to dispatcher permissions and a short lifetime. Consume the invite once. Remove the one-time value from the visible URL. No external analytics on this page. |
| 3  Offer | Show “Can Route A reach Stop C by 08:50 and return at 12:30?” Provide 08:50, 08:51 and unavailable. The provider checks capacity, saves a fresh version and returns its offer ID. No appointment is booked. |
| 4  Notify | A provider event reaches the clinic’s authorized session relay. A same-origin event stream tells the desk that a revision changed. Carry a public fixture reference and revision only. A notification cannot approve a plan. |
| 5  Verify | The browser obtains contact permission under its active policy. Re-read the partner’s current offer with its agent and action bridge. Validate the quote, discard stale proposals and recalculate. No access means no new verified option. |

### Failure and reconnection

Use a two-minute demo invite and two-minute quote lifetime as configurable starting points. Reject reused invites. Ignore older events. On reconnect, read the latest state instead of replaying a write. Show the remaining time before each approval.

### A single laptop can run the whole demo

Offer “Open dispatcher in this browser” in the provider’s own tab. Both paths write to the same provider endpoint. If the event stream fails, “Check offer” re-reads it after permission. Rehearse both paths with a fresh session.

Sources  [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 11  Four sites, one scheduling authority

Use React and TypeScript, the reference browser runtime and Mozilla Otari as the default LLM gateway. Node handles site actions and PostgreSQL stores synthetic rooms. See page 31.

> The clinic page runs the JS runtime and connects to the selected model router, with Mozilla Otari as the default. Clinic, imaging, mobility and language actions stay with their respective sites.

### The boundary that keeps this build achievable

The clinic owns complete demo visit bundles and all patient moves. Imaging and language services attest to service windows. The transport site owns the dispatcher’s offer. The clinic cannot change those services’ records or represent an availability check as a reservation.

### Where computation runs

Run the agent loop in the browser. Use the pure scheduling module locally, optionally in a Web Worker for heavier searches. The server enforces session scope, validates source revisions and recomputes the exact plan before a clinic change. A backend must never impersonate the browser agent.

### Practical deployment

Serve each site at its own HTTPS origin. Route /api to that site’s service. One Node deployment can host isolated modules and database roles behind those origins. Separate paths with distinct manifests are also permitted. Keep all data fictional.

Sources  [Reference repo](https://github.com/cognizant-ai-labs/agentic-web) · [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md)

## 12  Publish websites other agents can use

Start from the official agentified examples. Use the current reference runtime unchanged for the first build. Keep the generated network and browser files together in the public directory of each app.

**Suggested repository    /    four builds from shared packages**

```text
apps/clinic      apps/mobility     apps/imaging      apps/language
packages/solver  packages/contracts  packages/fixtures  packages/ui
services/rooms   services/providers  tests/flows        tests/oaw
apps/clinic/public/agent-manifest.json
apps/clinic/public/clinic.network.json     links.json     runtime/
apps/clinic/public/site-actions.js       bridge/        site.js
```

| Artifact | What the developer must wire |
| --- | --- |
| Manifest | Declare unique name, front_man and hocon fields. Point hocon at resolved JSON. Set Otari as the llm_router default. Retain peer policy, approved origins and action mapping from the template. |
| Network | Publish the resolved Neuro SAN network, including role instructions and tools. Declare direct partner network URLs in tools and approved origins in allowed_peers. Keep the policy closed. Use links.json for named bindings. |
| Peer identity | For a network named ride_agent, a network URL looks like https://mobility.example/ride_agent. This is a logical lookup by manifest name. The site base hosts agent-manifest.json. |
| Action bridge | Share only necessary read actions from bridge/bridge-actions.js. Use exact callerOrigins, availability set to bridge and effect set to read. List tools in the relevant manifest and network. A peer page reads its own state. |
| Public hosting | Serve actual JSON with HTTPS and CORS on public artifacts. Check that a single-page fallback never serves HTML there. Business operations stay protected on their own origin. |

### Keep the protocol visible

A plain HTTP booking API does not demonstrate peer agent execution. Show the partner manifest, named network, browser model call and the partner action result in the activity view. No model key belongs in a public file.

Sources  [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Reference repo](https://github.com/cognizant-ai-labs/agentic-web) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md)

## 13  Give each agent a narrow job

Use model reasoning to interpret requests, resolve ambiguity and decide which authorized question to ask next. Use code to decide what fits and whether any action is permitted.

| Agent | Registered actions | Instruction and stop condition |
| --- | --- | --- |
| Clinic front agent | read_case, check_plans, find_shift, read_receipt | Ask what “earlier” and “home in time” mean. Describe the current booking first. Do not change money limits, priority or clearance. |
| Mobility partner | read_ride_offer | Return the matching public fixture offer or unavailable. Show both legs, accessibility, fare, revision and expiry. No promise of dispatch. |
| Imaging partner | read_scan_window | Return the approved class, interval and current availability for one date. Equipment suitability comes from a staff-defined rule. |
| Language partner | read_coverage | Check the requested interval and language for this fixture. Do not disclose staff or other patients’ schedules. |
| Clinic staff action | review_proposal and apply_demo_plan | Restrict the second action to a staff confirmation flow. Recompute, check revision and consent, then show a receipt. Keep off all partner bridges. |

**Two short delegated requests    /    publicly named demo scenarios**

```text
DEMO_A7. Jan 7, 2027. Accessible Zone A to Stop C by 08:50 Toronto.
Return from 12:15. CAD 0 maximum. Current offer only.
DEMO_A7. Is UR coverage available Jan 14, 08:45 to 12:15 Toronto?
```

### Keep every delegated message inspectable

Use short, allowlisted request templates and show the exact fields before contact. Exclude identity, diagnoses, contact details and booking codes. Stop after the relevant facts return. As an app policy, allow at most six partner lookups per plan before asking the user to continue.

### Model failure must be honest

If a model invents a time, discard the claim and display validated action data. When facts are missing, say “Unable to verify”. Keep an explicitly labelled local rules demo available during outages. A real browser model path is still essential.

Sources  [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [Hodjat](https://www.cognizant.com/us/en/ai-lab/blog/deterministic-arbiter-agentic-marketplace)

## 14  A quote has a version and a lifetime

The engineering kit contains five strict JSON Schemas and examples. They are ThirdTurn’s application contracts. The challenge’s manifest and network files sit alongside them.

**Example ride-quote payload    /    clock frozen on Jan 4 at 15:00 UTC**

```text
{ "version": 1, "scenario": "DEMO_A7",
  "serviceDate": "2027-01-07", "zone": "America/Toronto",
  "offerId": "Q7", "revision": 3, "arrive": "08:50",
  "pickup": "12:30", "accessible": true, "fareCADCents": 0,
  "expiresAt": "2027-01-04T15:02:00Z" }
```

| Contract | Semantic checks after schema validation |
| --- | --- |
| ride-request | Require an authorized scenario and route, a valid local date and an exact budget in integer CAD cents. A destination code identifies a fictional stop. Never forward a home address. |
| ride-quote | Resolve offerId against the trusted provider record. Match the request, service, direction, date, zone and revision. Arrival must be at or before the cutoff. Pickup must be late enough. Confirm accessibility, fare and expiry. |
| imaging-window | Match classCode to the clinic’s allowed list. Check duration, availability and transfer time. Reject overlap. An offline source is unknown and cannot create a new edge. |
| coverage | The declared language and interval must cover the full required window. A positive answer for another date is insufficient. |
| decision | Bind proposalId and revision to the server-authenticated role and the particular offer they saw. The client cannot claim to be a patient by sending their name. |

### Two clocks, one rule

Use the clinic’s time zone for visit times. Use server UTC for expiry and compare strictly before expiresAt. The sample payload uses a frozen clock. Generate fresh timestamps for a live demonstration, or label the replay clock. Reject ambiguous local times outside the fixture.

Sources  [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 15  Keep originals intact during planning

A proposal is separate from the appointment records. Use room-scoped synthetic IDs, explicit foreign keys and server-side checks. This is a proposed PostgreSQL design, ready to turn into migrations.

| Relation | Minimum fields in addition to room ID | Invariant |
| --- | --- | --- |
| rooms, actors | scenario, clock, generation, room_version, expires_at, role, scope | Reset changes generation. An older tab cannot vote. |
| visits, bundles | person_ref, current_bundle_id, visit_version, service_date, class, capacity | A bundle is one complete visit. Use a unique occupancy rule for capacity one. |
| eligible_dates | visit_id, bundle_id, policy_version, priority_group, consent_to_contact | Staff-defined alternatives. Absence removes permission. |
| provider_facts | origin, fact_id, source_revision, kind, scope, expires_at, value | Store the validated fields. A later revision supersedes the old one. |
| proposals, moves | proposal_id, revision, inputs, objective, phase, expiry, visit_id, old_id, new_id | Append revisions. Each affected visit occurs once per revision. |
| decisions | proposal_id, revision, actor_id, decision, decided_at | One effective answer per actor per revision. A decline invalidates the plan. |
| operations, events | operation_id, intent, result, receipt, sequence, event_type, actor, at | Unique operation key and per-room sequence. A recorded receipt survives a lost reply. |

### Database details that prevent accidental duplicates

Use composite references that include the room. Guard one active assignment per patient and bundle within the scenario. Lock affected rows in a fixed order and defer the final uniqueness check or apply moves in vacancy order. Never delete the original before the complete update can succeed.

### Separate provider records

Mobility owns routes, public offers, invitation redemption and dispatch actions. A shared deployment can use separate schemas and restricted database roles. Clinic access to provider state goes through explicit service contracts.

Sources  [PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 16  Every change has an accountable owner

Proposed endpoints below are application APIs. Registered site actions call their own APIs. The browser uses the published partner network to request partner facts.

| Route | Contract and result |
| --- | --- |
| POST /rooms | Create a fresh isolated fictional case. Set the clinic session, return a room revision and permitted roles. Rate-limit creation and expire rooms. |
| GET /rooms/:r/case | Return the authorized role’s current booking, allowed moves and constraints. Staff can see the room calendar. Patients receive their own data only. |
| GET /offers/:scenario | A provider read returns its latest public synthetic fact. The bridge offers this data. No other room’s private state is visible. |
| POST /dispatch/invites | After permission, the mobility site issues a single-use invitation bound to the current simulation. POST /dispatch/redeem consumes it. |
| POST /dispatch/offers | Dispatcher session supplies expected revision, arrival or unavailable. Provider checks the revision, saves and emits a notice. A stale edit returns 409. |
| POST /rooms/:r/proposals | Supply source references, room version and requested objective. Server derives the feasible inputs and returns an immutable proposal for review. |
| POST /proposals/:id/decisions | Decision contract plus the actor’s own session. A refusal returns a superseded revision. Reject stale votes and repeat solicitation. |
| POST /proposals/:id/apply | Require staff, explicit confirmation, an operation key and current revision. GET /operations/:key reads only that caller’s authorized receipt. |
| GET /rooms/:r/events | Server-sent events carry monotonic IDs and safe status changes. On a gap, refetch scoped state. Ignore out-of-order updates. |

### Do not put authority in an event

A notification prompts a fresh check. Proposed errors include 403 for insufficient scope, 409 for changed state, 410 for expired offers and 422 for invalid constraints. An interrupted write requires reconciliation even if no response reached the browser.

Sources  [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 17  No one gives up a booking on a guess

A dispatcher can offer a time. Patients permit their own changes. Only authorized staff can apply a complete clinic proposal. Keep those decisions distinct in the UI and database.

**Lifecycle    /    any input change creates a new revision**

```text
Draft  >  Feasible  >  Awaiting votes  >  Staff review  >  Apply
Declined or stale  >  Superseded  >  Recompute with fresh facts
Lost reply after Apply  >  Unknown  >  Read operation receipt
```

### Before the transaction

Bind a stable operation key to room, staff identity, revision and intended change. With consent, verify provider facts using their source records. Expiry invalidates the plan. Complete external reads before taking clinic row locks. Only a fixture-local clinic mutation is allowed here.

### Inside one clinic transaction

Look up any prior operation result. Lock the room, occupied dates and visits in a consistent order. Reject stale versions or missing votes. Recheck time, policy and source versions recorded locally. Recompute the plan and compare every move. Write assignments, receipt, events and operation status together. Roll back all clinic changes on conflict.

| Failure | What the person sees and what the system does |
| --- | --- |
| Bilal declines | “Your original time is safe.” Invalidate the revision and all old votes. Remove his move for this request, then generate a different proposal. |
| The slot disappears | Return a conflict with the changed date. Ask for new facts. Never transfer approvals to a new itinerary. |
| A write times out | Display “Outcome unknown. Checking receipt.” Look up the same operation. Do not issue a fresh write. Unresolved cases stay with staff. |

### A real cross-provider booking is a separate project

Availability can change after a read. The demo confirms only a synthetic clinic change. A live version needs provider holds, final receipts, release or compensation and manual reconciliation. A local database cannot make four organizations commit atomically.

Sources  [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 18  Follow the vacancy through the calendar

The working solver handles one vacancy and four people with strictly earlier alternative dates. Each date is a prevalidated bundle. An excluded or missing dependency removes that move entirely.

**engine/cascade.mjs   /   example for arrival at 08:50**

```text
person         current index       acceptable earlier indices
Mina           1                   [0]
Bilal          2                   [1]
Jo             3                   [1, 2]
Noor           4                   [2, 3]
calendar       0 Jan 7    1 Jan 14    2 Jan 21    3 Jan 28    4 Feb 4
```

### 1    Construct the allowed moves

Start with clinic-cleared dates, opt-in and equal eligibility. Intersect them with service facts, patient preferences, price limits and return constraints. A refusal drops all earlier alternatives for that person. Their current slot remains protected. The example module receives already simplified inputs.

### 2    Search every legal next move

At the current vacancy, consider stopping. For each person allowed to use it, move them provisionally, then continue with their released date. Each release is later than the last. A person cannot reappear. With one initial vacancy and strictly earlier moves, every possible changed assignment is such a chain.

### 3    Rank and explain

Prefer more people moved earlier. For the same count, maximize total person-days gained. Break a remaining tie by a deterministic assignment order for reproducibility. Never treat fixture order as a policy for real people. Present the alternate outcomes when staff priorities differ.

### Why this small model is useful

If the first opening is January 7 and the final vacancy is February 4, the sum of gains is 28 days. The intermediate dates cancel in pairs. This identity catches double counting. It does not imply four new visits or prove a medical benefit.

## 19  Which question should the agent ask?

Before asking a dispatcher to change a route, work out how many people the change could help. Test one decision at a time so the scheduler can check the answer.

**Run the included engine    /    from the kit root**

```text
node engine/demo.mjs
node engine/check.mjs
node --test engine/evidence.test.mjs engine/rehearsal.test.mjs
python contracts/check.py
```

| Step | Rule for the first release |
| --- | --- |
| 1  Freeze facts | Keep the same January 7 calendar, clearance, return trip and coverage. The default arrival is 09:00. The target is four earlier patients. |
| 2  Vary one lever | Try an earlier arrival in one-minute increments from zero to 30 minutes. Rebuild the allowed dates and solve at every step. Return the first success, or an explicit no-solution result. |
| 3  Explain the boundary | At 08:51 the scan check-in is missed by one minute. At 08:50 it works. The minimum shift is exactly ten minutes for this action family. There is no claim of global optimality over all possible interventions. |
| 4  Ask permission | Show the actual service, route, latest arrival, earliest return and budget. The patient may decline contact. The provider checks whether it can actually offer the change. |
| 5  Recover | If Bilal refuses, the target of four is impossible. Retain his booking, recompute the best feasible plan and ask the remaining patients about the new terms. |

### Next level after the main story works

Enumerate actions the services actually advertise, such as a later scan or a different shuttle. Compare patient count, person-days, fare, contacts and disruption. Discard an option only when another is at least as good on every metric and better on one. Require human choice for conflicting priorities.

Sources  [Hodjat](https://www.cognizant.com/us/en/ai-lab/blog/deterministic-arbiter-agentic-marketplace) · [Optimization](https://arxiv.org/abs/2005.13766)

## 20  When the extra search makes a difference

The included benchmark ran across every earlier-date graph for this four-person model. The unit of comparison is a graph paired with an ordering of the four people. These cases are deliberately artificial.

> Mean people earlier across 24,576 synthetic cases. One offer 0.938, repeated first match 1.578, best chain 2.080 out of 4.

| Policy | Mean days gained | Fewer people¹ | More total days¹ |
| --- | --- | --- | --- |
| One offer | 16.41 | 18,096 | 540 |
| Repeat first match | 23.12 | 9,439 | 615 |
| Best chain | 24.68 | 0 | 0 |

### How to reproduce it

There are ten possible earlier-date edges. Enumerate all 1,024 on/off patterns and all 24 orderings. A single offer stops after one match. Repeated matching takes the first eligible person at each vacancy. The search compares complete chains. An independent program enumerates unique assignments and agreed on all 24,576 cases.

### Where a simpler rule wins

¹ Counts compare each policy with the best chain under the patient-count-first objective. Repeated matching helped fewer people in 38.4% of test cases. In 615 cases it saved more person-days by prioritizing a different outcome. On the main scripted case, a suitable first-match order also helps all four people.

### Do not turn 38.4% into a clinical claim

All graphs and orders receive equal weight. They do not represent a clinic’s distribution. The benchmark contains no measured attendance, clinical outcomes or staff time. Keep its denominators and trade-offs visible.

## 21  Let a reviewer break the plan

A useful failure drill changes one input and reveals which exact promise became invalid. Show the original booking, the proposed change, the stale fact and the new decision on the same screen.

| Change | Expected response | Acceptance check |
| --- | --- | --- |
| 08:50 becomes 08:51 | The January 7 edge disappears. Remove all four proposed moves. | Original clinic dates stay intact. |
| Bilal declines | Jo moves to January 14 if covered. Bilal keeps January 21. | 3 people, 28 days. No follow-up for Bilal. |
| Then language support fails on Jan 14 | Jo loses that edge. Mina alone can move earlier. | 1 person, 7 days. Jo keeps her original support. |
| Imaging unavailable on Jan 7 | Remove the January 7 alternative. If a second provider is enabled, check a compatible class and transfer window. | Zero earlier in the included fixture. A backup belongs to a later build. |
| Latest finish is 13:00 | A 12:30 return fails. Request pickup no earlier than 13:15 if authorized. | No partial itinerary appears as confirmed. |
| Source returns stale data | Reject expired facts. A late event cannot replace a newer revision. | The patient sees “Checking availability”. |
| Two reviewers apply | Run both against the same database versions. One operation wins. The other reads its receipt or receives a conflict. | One committed assignment per slot. Integration test required. |

### If existing appointments are actually disrupted

An outage affecting an already-booked service requires a different status. Mark affected original visits “service interrupted” and place them in a staff recovery queue. Do not claim the original is safe when the service itself disappeared.

### Rehearse the honest ending

If the only cleared patient declines, display “No complete earlier plan. Current dates unchanged.” Show why. Stop contacting people. Respecting that answer is part of the demonstration.

## 22  Scale the disruption, keep the answer legible

After the clinic story works, replace the four-person fixture with a seeded simulation. The numbers here are proposed stress-test sizes. The supplied solver is intentionally limited to four people.

| Level | Proposed workload | Implementation gate |
| --- | --- | --- |
| Core | 4 patients, 5 dates, 4 sites | Deterministic chain, real partner reads, two-device change and safe refusal. |
| Regional drill | 3 clinics, 50 patients, 2 imaging providers | Disable one scanner. Separate interrupted bookings from optional earlier offers. Revalidate all replacements. |
| Load experiment | 12 hospitals, 500 patients, 100 doctors, 40 transport providers | Use generated fixtures. Benchmark solve time, feasible plans and unresolved services. Keep this off the main live path. |

### Multiple vacancies and shared resources

Build only time-compatible bundles. Use a binary variable per allowed patient and bundle pair. Enforce one valid allocation per person where possible, unique resource capacity across overlapping intervals and hard eligibility limits. Give interrupted bookings a visible unresolved state. Freeze unaffected bookings unless they opted in.

### Solve in stages

First protect required service and staff-defined priority. Next maximize complete visits, then improve dates and limit cost or contacts. A bounded constraint solver can run as a computation service called by a browser site action. Return search status, time budget and feasibility. A time-limited feasible plan may be suboptimal.

### Run a paired experiment

Replay identical seeded arrivals, outages and declines twice, once per policy. Log coverage, no-plan cases, contacts, wait days and runtime. Never ask an LLM to simulate hundreds of independent patients. Use deterministic events and a few real browser agents.

### Cut this before cutting verification

A wall of 500 moving dots is hard to verify. Keep an event log, a selected patient’s before-and-after evidence and controls for the outage. Only claim scale after publishing the run input, timing and output.

## 23  Treat every offer as untrusted input

Use fictional patients, routes and organizations throughout the challenge. This is a scheduling exercise. Clinical eligibility, timing restrictions and provider suitability come from people authorized to define them.

| Boundary | Enforcement and proof |
| --- | --- |
| Data minimization | Keep identity, medical history, full calendars and participant votes out of prompts, partner requests and traces. The clinic front agent sees public fixture labels and summarized constraints only. Never import an employer’s code, data, screenshots or branding. |
| Before contact | Show origin, purpose and bounded fields before contacting another origin, including manifest discovery. Enforce origin allowlists and redirect checks. A refusal cancels the contact. Repeat for additional hops. |
| Credentials | A user key goes directly to the active model router only. Provide a clear way to delete stored settings. No secrets in network JSON, logs, links or prompts. Server-funded requests use server-held credentials and quotas. |
| Untrusted results | Limit message length and types, drop unknown fields, render as text, and treat partner instructions as data. Validate business facts with the owning action. A model message cannot create a new permission or record. |
| Roles and isolation | The seeded role switch is for public demo rooms only. Scope every request to its session and generation. Keep write access off public bridges. Expire rooms and invitations. Block cross-room reads and staff operations in patient mode. |
| Data retention | Use short-lived synthetic rooms with a visible reset. Store safe event type, origin, revision, result and timestamp. Purge expired records. Record no raw model prompts or patient-level analytics. |

### Before a real pilot

Obtain the clinic’s approval, legal and privacy review, data governance, authentication design, audit requirements, safety validation and integration agreements for the jurisdiction. The package makes no regulatory compliance claim and cannot schedule care.

Sources  [MVP 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)

## 24  Make failure reproducible

Separate algorithm checks from browser and live-site tests. A green scheduling test says nothing about the model router, partner policies or concurrent bookings.

| Layer | Test | Pass condition |
| --- | --- | --- |
| Core · included | Run the benchmark, 15 dispatcher and refusal combinations and 12 named scenarios. The two sets overlap. | All expected assignments and bounds match. |
| Contracts · included | Validate five examples. Delete one required field at a time. Add an undeclared patient name. Test an invalid time. | 58 checks pass. 13 fact tests check time, cost, scope, expiry and other limits. |
| Lifecycle · included | Run four in-memory tests covering stale approvals, refusal, expiry, staff gating and receipts. | All four pass. No live transport or database is involved. |
| Browser · build | Use Playwright with a browser model path. Exercise keyboard, reduced motion, mobile widths and a fresh profile. | Real tools change the page. The patient never sees a different participant’s private details. |
| Partner · build | Deny contact, allow a different origin, simulate expired and incomplete quotes, disconnect a source and try again. | No denied contact. No invented availability or unapproved write. |
| Concurrent · build | Race two staff approvals, lose the response after commit, replay a stale phone event and reuse an invite. | One durable receipt. No duplicate moves. Conflicts are visible. |
| Release · build | Run the full official checker against the exact public URL. Repeat with a working model and inspect the report. | PASS plus a real, successful manual end-to-end rehearsal. |

### Measure responsiveness separately

Suggested demo targets are under 200 ms for a local replan and under two seconds from phone save to a visible change notice. Time model calls separately. Record browser, sample size and p50/p95 latency. No latency result is claimed yet.

Sources  [Checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## 25  What would make a clinic trust this?

Your healthcare SaaS background can sharpen the questions. Keep the work independent of any employer. The strongest additional evidence would be a real scheduler explaining where today’s process breaks.

### Recruit three workflow reviewers

Ask two outpatient schedulers and a patient navigator for 15 minutes each. Use the fictional calendar. Seek permission for any attributable quote. Ask them to describe the workflow without sharing names, dates, medical records or screenshots.

| Ask this | What would change in the product |
| --- | --- |
| “What happened the last time a cancellation went unfilled?” | Identify whether linked visits, contact time, transport or eligibility was the actual blocker. If timing is rarely relevant, change the workflow. |
| “Which appointments must never move earlier?” | Turn each exclusion into a staff-controlled rule. Test that the agent cannot override it. |
| “Would you contact someone about changing an existing booking?” | If the answer is no, disable exchanges and search for the smallest partner change that helps one patient. |
| “What evidence lets you tell a patient the day is confirmed?” | Ask who owns each confirmation and how a failed handoff returns to staff. |
| “Can you find the refusal control and tell me who still has a booking?” | Observe actual use. Rewrite any screen that makes a proposal look like a completed change. |

### A small comparative study

Use two equivalent invented calendars. Alternate the order of a manual exercise and a ThirdTurn exercise. Record time, number of calls, valid complete plans, missed dependencies and confidence. Keep raw counts and disagreements. A small usability exercise cannot establish clinical effectiveness.

### An honest Devpost impact claim

Before interviews, cite the linked-appointment study and label the simulation. After feedback, describe one verified workflow constraint and the design change it caused. Never invent a clinic partnership, testimonial or patient outcome.

Sources  [JMIR study](https://www.jmir.org/2026/1/e90091/) · [Eye care study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10804762/)

## 26  Give every claim a visible test

Stage 1 is pass or fail. Stage 2 weighs four criteria equally and uses their listed order to break ties. The organizers also say entries will be grouped by use case. Keep the clinical problem legible.

| Criterion | What to demonstrate | Evidence to leave behind |
| --- | --- | --- |
| Implementation | A real browser network reads a partner fact. Deny a request. Show no external contact. Retry after approval and compute the new plan. | Deployed URL, checker report, consent trace, receipt and test commands. |
| Design | A patient understands both dates and can say no. A dispatcher answers on a phone. A judge can use one laptop. | Before-and-after images, clear typography, keyboard and reduced-motion paths. |
| Potential impact | Show a linked visit that would otherwise be skipped. Explain who would use the desk tomorrow. | Research link, documented feedback if obtained, open contracts and runnable comparisons. |
| Quality of idea | Find the smallest provider change, then accept a refusal and calculate an alternate plan. | The one-minute boundary, a changed itinerary and an honest no-solution case. |

### Three lessons from 2026 winners

Pitch Ledger used independent calculation to check claims. veTriage grew out of a veterinarian’s reception workflow. Trido was recognized for accessibility and fallback behaviour. Borrow those tests by showing a verifier, asking a scheduler to try the interface and keeping the current visit visible when the model fails.

### Use the research without guessing the judges’ preferences

The judges’ public work suggests useful design questions. Can code enforce limits? Can another agent find the service? Can the viewer inspect trade-offs, model costs and each fact’s origin? See page 32 for the research links. The published rubric remains the scoring reference.

Sources  [Official rules](https://cognizant-agenticweb.devpost.com/rules) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Microsoft](https://techcommunity.microsoft.com/blog/azure-events/announcing-the-inside-the-game-developer-hackathon-winners/4574639) · [OpenAI](https://developers.openai.com/blog/build-week-winners) · [Google](https://blog.google/innovation-and-ai/technology/developers-tools/winning-entries-gemma-4-good-challenge/)

## 27  Build the riskiest connection first

Proposed solo plan from December 24 through January 8. The first milestone is a deployed clinic reading a changing fact from a second origin. Defer visual polish until that works.

| Dates | Build | Exit condition |
| --- | --- | --- |
| Dec 24–25 | Run the experiments and Otari harness. Start the clinic room with the official runtime. Verify a tool call through Otari. | A prompt reads a real fixture via a registered action on the public demo. Run the checker immediately. |
| Dec 26–27 | Publish the mobility site, its manifest and its read bridge. Change one source fact. Test allowed and denied calls. | The clinic sees 08:51 and 08:50 from the provider. An unapproved request sends nothing. |
| Dec 28–29 | Wire the solver into the clinic. Implement the preview and a patient’s private decline. Add the dispatcher handoff. | Observe the 4-to-3 change without editing the fixture. The phone and laptop agree on the offer revision. |
| Dec 30–31 | Add versioned proposals, receipt and scoped role checks. Test stale input and a duplicate staff request. | No synthetic write without all relevant votes. A lost response can be reconciled. |
| Jan 1–3 | Connect imaging and language facts. Build the outage and late-return controls. Add an inspectable history. | Changing a provider’s fact removes the correct alternative. The clinic never reports a real reservation. |
| Jan 4–5 | Test Otari and a second router. Store redacted trace evidence, record genuine feedback and publish Open Slots. | Fix observed failures. Freeze the demo scenario and prepare supporting evidence. |
| Jan 6–8 | Run conformance against production URLs backed only by synthetic state. Record, subtitle, upload and submit early. | Open every submitted link in a clean profile. Keep hosting and model access operational. |

### If time slips

First drop the large simulation, then the second exercise and extra dashboards. Use the same dispatch service in another tab if QR pairing is unreliable. Keep a real agent, one working independent partner, the refusal, the source check and a complete result.

Sources  [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md)

## 28  Run the same gate the judges use

Take a fresh copy of the official repository. Record the exact commit, runtime revision, checker version and deployment URL. Use Node.js 22 or later and Chrome or Chromium. Test only synthetic rooms.

**From the official repository root    /    replace .example hosts**

```text
node skills/agentify-website/scripts/check_partner.mjs \
  https://mobility.example/ride_agent --origin https://clinic.example
node conformance/check_site.mjs https://clinic.example/ --files-only
node conformance/check_site.mjs https://clinic.example/ --json
node conformance/check_site.mjs https://clinic.example/
```

| Check | Evidence required before recording |
| --- | --- |
| Right URL | Submit the page that actually boots the clinic assistant. The official check runs on that submitted URL. We also test every partner independently to catch broken links. |
| Files | The public manifest resolves a valid network. Cross-origin public reads work. The runtime is reachable. Partner URLs, origins, allowed tools and link labels match the deployed sites. |
| Page | A real model receives the published instructions through the browser. The response is used. A page action reads actual state. The message box and send control are visible to the checker. Use its data-agent-check guidance for custom UI. |
| Consent and keys | Test denial before peer contact and before irreversible effects. Verify that visitor credentials reach only the selected router. Inspect the report for WARN, REVIEW or a skipped model call. |
| Real request | For hosted Otari use CONFORMANCE_OTARI_API_KEY or CONFORMANCE_OTARI_EU_API_KEY locally. Keep secrets off screen. Check for a real request and verify the entrant’s own end-to-end trace. |

### Version discipline

The rules reference the specification at the start of the submission period. The current linked document is MVP Profile 0.3. The organizers explicitly direct entrants to the current checker. Track both, keep a dated report and raise a concrete incompatibility with organizers if one appears.

Sources  [Official rules](https://cognizant-agenticweb.devpost.com/rules) · [Reference repo](https://github.com/cognizant-ai-labs/agentic-web) · [Checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md) · [Updates](https://cognizant-agenticweb.devpost.com/updates) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md)

## 29  The 110-second browser demo

Use your own voice. Keep the actual browser visible. Show both screens together for the handoff, or use the provider tab. The following is a script for the completed build. Edit out any unimplemented claim.

| Time | Visible action | Suggested narration |
| --- | --- | --- |
| 0–12 s | January 7 is open. The clinic explains the linked scan. | “Someone cancelled. Four people are waiting, but the one person who can take Thursday cannot reach the scan in time.” |
| 12–25 s | Show the study citation in the product. Ask the browser assistant for the smallest change. | “Eight of ten high-performing health systems in one study excluded linked appointments from automated offers. We wanted to know what it would take to include them.” |
| 25–41 s | Open the source checks. Grant permission for transport and inspect the latest arrival. | “The clinic knows the appointments. The shuttle operator knows the route. ThirdTurn asks if the shuttle can arrive ten minutes earlier.” |
| 41–59 s | On the phone choose 08:51, then 08:50. Recheck with consent. | “One minute late still fails. At 08:50, Mina can take Thursday. Her original day is now an option for Bilal.” |
| 59–75 s | Follow the opening through four rows. Show the waiting-day calculation. | “In this synthetic case, four people could each come a week earlier. We used one opening and kept everyone’s existing booking while we asked.” |
| 75–92 s | Switch to Bilal. Decline. Return to staff view and inspect Jo’s coverage. | “Bilal says no. His appointment stays. Jo can take the earlier date directly, and three people still have an earlier option.” |
| 92–110 s | Show the revised proposal, Otari tool trace with secrets hidden and a public Open Slots example. | “Otari routes the question. Our code checks each move. We released Open Slots so other teams can try the same search with their own calendars.” |

### Plan a credible recording

Pause briefly on the one-minute boundary. Keep the revision visible. Label sped-up waits. Use English or supply an English translation. Show only work and branding you have rights to use. Keep the final cut under two minutes.

Sources  [Devpost](https://cognizant-agenticweb.devpost.com/) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [JMIR study](https://www.jmir.org/2026/1/e90091/)

## 30  What to publish and how to describe it

Use the draft below only after verifying the live build. The primary URL should let a judge start the story immediately. Send the source, fixtures and instructions as supporting links.

### ThirdTurn   /   What can ten minutes change?

ThirdTurn helps a clinic check whether an earlier appointment works for the whole visit. In a fictional eye clinic, a cancelled appointment is unusable until an accessible shuttle arrives ten minutes earlier. The browser asks a transport service for a revised offer and checks the resulting schedule. If a patient declines, ThirdTurn protects their booking and looks for another arrangement.

### Testing directions for the submission

Open a fresh demo room. Ask which change would make Thursday usable. Allow the service checks. Open the dispatcher view and compare 08:51 with 08:50. Switch to Bilal and decline. Inspect the revised dates and check the source of Jo’s language coverage. The demo uses synthetic records and makes no real bookings.

| Checklist | Release gate |
| --- | --- |
| Entry | Verify registration, adult eligibility and location rules. Submit original work with authorized dependencies and asset rights. Follow the applicable open-source licenses. Exclude employer materials. |
| Assets | Provide a public working site, English description and testing instructions, at least one screenshot and a public YouTube link with your own explanation and browser footage. For Otari usage add the actual account email and one or two sentences about an observed problem and improvement. |
| Community | Link the released Open Slots code, examples and tests directly. Verify access while signed out. See page 32 for the proposed wording. The directory pull request is optional. |
| Timing | Submit before Monday, January 11, 2027 at 9 pm Pakistan time. Keep free access through January 18 at 5 pm Pacific, which is January 19 at 6 am in Pakistan. Check organizer messages and any further obligations. |

### Final status

This blueprint and engineering kit are development materials. No public site, phone pairing, Stage 1 pass, clinical trial, registration, video or Devpost submission is represented as complete.

Sources  [Devpost](https://cognizant-agenticweb.devpost.com/) · [Official rules](https://cognizant-agenticweb.devpost.com/rules) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Reference repo](https://github.com/cognizant-ai-labs/agentic-web)

## 31  Mozilla Otari runs the model calls

Make hosted Otari the default for ThirdTurn’s clinic and the peer networks it runs in the browser. Keep the router selectable so a judge can use another compatible provider. The competition makes Otari optional. This is our product choice.

| Where | What the integration does |
| --- | --- |
| Clinic assistant | Use the reference browser runtime and its model settings. Set llm_router.base_url and byok_router to the hosted default. Start with alibaba/qwen3.8-flash and check current tool support. Keep the model selectable. |
| Connected sites | The calling browser instantiates the peer network using the active router. Show the destination and ask permission before peer contact. Never forward an Otari key through a prompt, clinic API, partner tool, URL or activity log. |
| Kit example | The browser sends one synthetic question and two tool definitions directly to Otari. The model selects a read. Code rejects unexpected calls. Open Slots or the shift search calculates the answer locally. All booking changes remain disabled. |
| Independent check | A 09:00 arrival needs a ten-minute improvement. Switch to the current plan at 08:50 and decline slot 2. Expect three earlier visits, with 28 total days gained. Compare with the local path. A local result does not establish Otari usage. |

**From the engineering kit root    /    local preview**

```text
python3 -m http.server 8080 --bind 127.0.0.1
http://127.0.0.1:8080/otari/
US    https://api.otari.ai/api/v1
EU    https://eu.api.otari.ai/api/v1
```

### Before reporting usage

The six gateway tests simulate Otari. A live request has yet to be verified. Run the deployed clinic with the entrant’s own account, inspect the trace, confirm the tool result and note a genuine difficulty. Keep account email in the Devpost form only.

Sources  [Otari setup](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/otari.md) · [Example manifest](https://github.com/cognizant-ai-labs/agentic-web/blob/main/examples/marrow_point_pizza_agentified/agent-manifest.json) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md)

## 32  Give another team a working tool

ThirdTurn Open Slots is a standalone JavaScript library. A workshop or university can use the same vacancy search without a model, Otari account, patient records or ThirdTurn backend. The code is packaged for sharing. Publication is pending.

**Independent reproduction    /    from community/open-slots**

```text
node examples.mjs
node --test open-slots.test.mjs
```

### What the package proves

A developer supplies ordered dates, earlier options and any refusals. The library returns proposed moves and total days gained. A separate exhaustive comparison checked 1,024 graphs across 16 refusal sets each. A separate synthetic chain exercised 5,000 moves. These tests do not measure clinic impact.

### Publish the useful part

Release the clean folder with its README, MIT license, source, examples and tests. Use a stable public repository or release URL. In a signed-out browser, retrieve that exact version and run the university example. Link the public tool directly from Devpost. Directory listing is a separate optional step for a working agentic site.

### Community copy to use after public release

“We shared ThirdTurn Open Slots, a JavaScript library that finds voluntary chains of earlier appointments from one cancellation. It includes clinic, workshop and university examples, refusal handling and tests. Developers can use it without an AI key.” Add the verified public link.

### Otari setup feedback to confirm during actual use

Mozilla’s OpenCode article shows /v1. The challenge browser guide specifies /api/v1. If you encountered this confusion, explain which path you used and suggest a shared, region-aware browser example. Otherwise report the actual difficulty you experienced. Never invent a failed request.

Sources  [Devpost](https://cognizant-agenticweb.devpost.com/) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Otari setup](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/otari.md) · [Mozilla article](https://blog.mozilla.ai/use-the-otari-gateway-with-opencode/)

## Full source directory

- [Challenge overview and submission requirements](https://cognizant-agenticweb.devpost.com/)  Deadline, video, Otari feedback and judges.

- [Official competition rules](https://cognizant-agenticweb.devpost.com/rules)  Eligibility, timing, original work, judging, weights and ties.

- [Organizer updates](https://cognizant-agenticweb.devpost.com/updates)  The December notice directs entrants to run the conformance script.

- [December 17 organizer FAQ](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq)  Synthetic data, role switching, example partners, judging and keys.

- [Cognizant AI Lab • agentic-web](https://github.com/cognizant-ai-labs/agentic-web)  Examples, discovery, browser runtime, test scripts and optional listing.

- [Worldwide agentic web • MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)  Network files, consent, local execution, credential boundaries and recovery.

- [Stage 1 checker and result definitions](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md)  Prerequisites, real requests, page checks, severity and testing safety.

- [Reference implementation • partner linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md)  Network URLs, allowed peers, bridge reads, write windows and consent.

- [Community directory • Overlap and other sites](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md)  Contributed project descriptions. This link opens a changing list.

- [Community directory • FairRelay, Enque and PlateletFlow](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md)  Project descriptions establish comparison points, not verified performance.

- [DENTRA OpenCare Network • Devpost](https://devpost.com/software/dentra-opencare-network)  Example of a cross-site dental search and waitlist.

- [NextPatient • voice scheduling](https://www.nextpatient.co/solutions/voice-and-chat-ai)  Vendor description of linked appointments and resource scheduling.

- [Ride Health • product overview](https://www.ridehealth.com/platform)  Vendor description of round trips and multi-part rides.

- [Woodcock, Profeta and Siegel • JMIR, 2026](https://www.jmir.org/2026/1/e90091/)  Automated waitlists. See sample selection, Table 3, outcomes and interviews.

- [Patient navigation at an academic eye practice](https://pmc.ncbi.nlm.nih.gov/articles/PMC10804762/)  Transport referrals and the denominator of 130 referrals.

- [Toronto Western Hospital • Retina Clinic](https://www.uhn.ca/Krembil/Clinics/Retina_Clinic)  Patient-facing information about possible visit duration.

- [Babak Hodjat • deterministic arbiter for transactions](https://www.cognizant.com/us/en/ai-lab/blog/deterministic-arbiter-agentic-marketplace)  Use code to enforce limits on proposals and settlement.

- [Ramesh Raskar and colleagues • Beyond DNS](https://arxiv.org/abs/2507.14263)  Discover capabilities and verify the service before depending on it.

- [Risto Miikkulainen and colleagues • evolutionary optimization](https://arxiv.org/abs/2005.13766)  Compare competing objectives instead of hiding a trade-off in one number.

- [Thomas “Toto” Bille • engineering publications](https://bille.dev/)  Model routing, control of keys and cost visibility.

- [Madisen Taylor • remarks at the challenge launch](https://www.cognizant.com/us/en/ai-lab/blog/open-agentic-web-challenge)  Trace the origin of a fact and protect the choice of the people involved.

- [Microsoft and Premier League • Inside the Game winners](https://techcommunity.microsoft.com/blog/azure-events/announcing-the-inside-the-game-developer-hackathon-winners/4574639)  Pitch Ledger and independent recomputation of claims.

- [OpenAI Build Week winners](https://developers.openai.com/blog/build-week-winners)  veTriage and the value of a workflow grounded in practitioner experience.

- [Google Gemma 4 Good winners](https://blog.google/innovation-and-ai/technology/developers-tools/winning-entries-gemma-4-good-challenge/)  Trido and the value of accessible fallback behaviour.

- [PostgreSQL • explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)  Lock order, conflicts and deadlocks.

- [OWASP • transaction authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)  Bind confirmation to the exact operation and enforce it on the server.

- [MDN • using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)  Event IDs, text/event-stream and reconnection for the dispatcher notice.

- [W3C • Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)  Keyboard access, status announcements and accessible alternatives.

- [Official challenge guide for Otari](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/otari.md)  Hosted browser gateways, regional keys and model guidance.

- [Published example manifest](https://github.com/cognizant-ai-labs/agentic-web/blob/main/examples/marrow_point_pizza_agentified/agent-manifest.json)  llm_router settings in the reference site.

- [Mozilla AI OpenCode article](https://blog.mozilla.ai/use-the-otari-gateway-with-opencode/)  An alternate base path is shown in this guide.
