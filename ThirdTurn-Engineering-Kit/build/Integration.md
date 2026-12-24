# From the experiment to a working clinic

## First decision

Use hosted Mozilla Otari as the default for the clinic and for partner networks instantiated by its browser. Reuse the official provider panel so the user can choose an alternative router. The minimal live-request example in [otari](../otari/README.md) exercises real tool selection with synthetic prompts. Link the same read-only calculation handlers to the published agent runtime for the submitted page. Never run the test harness behind the runtime as a second model call. Use the integrated app’s own requests as evidence. [Release criteria](Release.md) cover the Devpost fields and community release.

## Start with a thin end-to-end slice

Keep the kit open next to a fresh checkout of the [official repository](https://github.com/cognizant-ai-labs/agentic-web). Record its Git commit. Use the supplied runtime, example page, template and current [partner linking guide](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md). Build in a new app directory. The engine included here is independent of those templates.

1. Make a React and TypeScript clinic page with a synthetic case and a plain button that reads the authorized desk state. Mount the reference browser assistant once on the client. Avoid double registration during component remounts. Use the same domain operation for the visible button and the registered read_case tool.
2. Start with a single front agent named clinic_desk in a network named clinic. Include an explicit goal, constraints, tool use, factual reporting instructions and refusal path. Keep the official template’s partner and security rules. Use a real model. A visible page response must use its output.
3. Deploy the clinic without a partner on day one. Ensure the public manifest is adjacent to the served page. The resolved JSON must describe the agent actually running in the browser. Run the full checker with a disposable synthetic room and inspect the result.
4. Publish mobility on a second origin. Use network ride_agent, entry agent dispatch_reader, and a bridge read named read_ride_offer. Return the public demo route version from the provider’s own service. Declare the correct caller origin. Keep dispatcher writes in the provider’s own app.
5. In the clinic network, declare the literal partner network URL in tools. Declare its origin in allowed_peers and supply a human-facing label in link_labels. Rebuild both sites. A consent card should name the real destination and the narrow purpose before contact. The consent step happens before the manifest fetch.
6. Ask the clinical desk about the latest possible arrival, decline the first contact and verify no traffic. Consent on a new attempt. On a second browser, change the source from 08:51 to 08:50. Recheck with fresh consent and confirm different evidence on the desk. This is the first release milestone.
7. Integrate the timetable search. Normalize the result with a dedicated adapter. Never let the model supply an unverified fare, clinical flag or consent. Display candidate changes and reasons. Add room-bound acceptance only after verifying this flow.
8. Add imaging and language one at a time. For every provider implement the fixture page, public agent files, one functional action, a check for denied origin, a changed fact test and an unavailable result. Test the exact production hostnames.

## Official development commands

Run from the root of the official project. The first three commands target an upstream example. Use separate terminals for running servers. Never connect a test to real-world side effects.

```sh
node skills/agentify-website/scripts/build_network.mjs examples/harbor_tours_agentified/marrow_point_harbor_tours.hocon --manifest examples/harbor_tours_agentified/agent-manifest.json --check
node skills/agentify-website/scripts/serve_site.mjs examples/marrow_point_pizza_agentified --host ::1 --port 8083
node conformance/check_site.mjs 'http://[::1]:8083/' --local-site --show-browser
```

After building your own sites, replace reserved example domains with the actual deployed domains. Run on Node 22+ with Chrome or Chromium. Provide the documented checker environment variable for the router used by the page without exposing the value.

```sh
node skills/agentify-website/scripts/check_partner.mjs https://mobility.example/ride_agent --origin https://clinic.example
node conformance/check_site.mjs https://clinic.example/ --files-only
node conformance/check_site.mjs https://clinic.example/ --json
node conformance/check_site.mjs https://clinic.example/
```

Repeat for imaging and interpretation. The official build should generate the actual network JSON. The application contracts in this kit do not contain the machine-readable network graph. Use the current reference files to avoid stale copies.

## Proposed origin map

| Logical origin | Network | Agent-visible capability | Owner-only operation |
| --- | --- | --- | --- |
| clinic.example | clinic | website_read_case, website_check_plans, website_find_shift, website_read_receipt | Role-bound review, decline, apply the synthetic plan |
| mobility.example | ride_agent | website_read_ride_offer | Dispatch session redemption and offer revision |
| imaging.example | scan_agent | website_read_scan_window | Equipment availability change |
| language.example | language_agent | website_read_coverage | Fixture language window change |

Use one approved canonical origin per service. The table names are suggested implementation identifiers. Confirm the actual registered tool names in compiled output. In a Next.js deployment, put the static artifacts in public/ with a client-side runtime mount. The reference lightweight site server instead serves a plain site directory. Keep root paths, base URLs and CSP consistent with whichever layout you choose.

## The model’s boundaries

Use these instructions as content inside the current template. The runtime must validate each tool request. The instructions alone do not enforce the boundary.

**Front agent**

> You help outpatient schedulers assemble complete visits. Read the case before making a claim. Ask one clarification when cost, accessible transport or required return time is unknown. Ask permission for each relevant provider. State the source and freshness of every time. Never manufacture clearance, infer a diagnosis, override a refusal or treat an offer as booked. Explain a changed plan using the moves returned by the solver. Send unresolved or conflicting requests to staff.

**Provider agent**

> Read only the current public fixture fact for the requested service. State the revision and expiry or report unavailable. Do not infer personal details or tell the clinic to perform other actions. Never make or alter an appointment.

**Source verification**

1. In a provider’s own handler, read its current record and return only permitted fields. An absent, invalid or negative response is a reason to block that candidate.
2. Capture the structured tool result at the application boundary, independently of the answer text. Where only text is returned, require a source-owned lookup by the approved origin and offer reference before showing a verified state. If it cannot be checked, leave it unverified. Do not call URLs suggested in free text.
3. Check the registered origin, room, service day, class, version, expiry and quote-to-request association against that provider. Use a JSON Schema 2020-12 validator with format assertions. Map the observed results to the example engine. The fixture's source list is a trusted test input only.
4. A schema confirms shape. Verify availability, string enumerations, duration arithmetic, fare in integer cents, route and return buffer explicitly. Expose precise rejection reasons only to the relevant role.
5. As each approval is collected, show the exact date and quote that person accepted. Any material change creates a new proposal and clears prior approvals. On an unknown outcome, query the existing receipt. Never replay a pending write blindly.

## Pairing the dispatcher

A public fixture code like DEMO_A7 selects a route family. It is not an authorization secret. A real demo must assign every visitor an isolated scenario. Use a random public simulation alias for harmless route snapshots. Exchange a separate one-time invitation for a provider-owned, short-lived dispatcher session. Bind the session to the scenario generation. Use an opaque QR handoff without credentials or patient data in query parameters. Do not log invitation values.

Send only a revision notice to the clinic on an explicitly authorized channel. Ignore duplicate and out-of-order notices. An event is not an authoritative availability result. The browser must retrieve the current provider fact with permission. If the stream disconnects, offer manual refresh. Let judges use the provider tab on the same machine without granting staff powers to the phone.

## Release rehearsal

- A first-time visitor can find the prompt, see a synthetic label and use a working model in a supported browser. Real model setup is explained on the page.
- Capture safe event metadata in the inspector. Avoid storing prompt transcripts, API keys, booking tokens, private context or other participants’ activity in a patient view.
- Save a representative run with site builds, model name, router, times and revisions. Inspect provider requests after each approval and after a denial.
- Test the acceptance steps in the CSV and record the evidence. Verify patient and staff flows in two separate sessions. Run a genuine database conflict test. The Node rehearsal cannot prove concurrent correctness.
- Keep the directory listing, helper library and official submission distinct. The Devpost submission links to the public working page and a public YouTube video with human narration.
