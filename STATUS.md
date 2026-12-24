# ThirdTurn status

December 24, 2026. Milestones 1 to 8 of 9 in [PLAN.md](PLAN.md) are built, and online. What is left needs the owner: a real phone, a tester from outside, the video and the submission.

**Online:** [thirdturn.vercel.app](https://thirdturn.vercel.app), on Vercel with a Neon database. On December 24, 2026 the official checker passed on all four public sites and three partner links, with a real model answering on each. The full story also passed there in three separate browsers, with a scripted stand-in for the model in the assistant part.

**Not done, and not claimed:** nothing is submitted, and no person outside the project has tried it.

## Run it

Needs Node 24, PostgreSQL 16 command-line tools, and Google Chrome for the browser tests.

```sh
npm install
npm run build
cp .env.example .env # then fill in the two keys. The rest works without them
npm start            # clinic at http://127.0.0.1:8180
npm run start:phone  # the same, open to your own network, so a phone can scan the code
npm run db:stop      # stops the private database
```

The database is private to this folder (`.data/`, socket only). It does not touch any other PostgreSQL.

| Site | Address | Published agent |
| --- | --- | --- |
| Clinic | http://127.0.0.1:8180 | `clinic` (`clinic_desk` and `plan_reader`) |
| Mobility | http://localhost:8181 | `ride_agent` |
| Imaging | http://[::1]:8183 | `scan_agent` |
| Interpretation | http://[::1]:8184 | `language_agent` |

## What works

- **Two connected experiences.** `/` is the public homepage. **Launch Interactive Demo** opens the application, which also has its own address, `/app`, for judges. Old links to screens still work.
- **A homepage that calculates.** Visitors move the shuttle between 08:30 and 09:00 and four appointments move with it, worked out by the same scheduling code as the application. They can also let any person refuse, try the permission step with a prepared reply, and run both solvers on all 1,024 patterns in their own browser. It says it is illustrative and contacts no partner.
- **A guided demo.** Launch opens a short picture story, then a bar explains each step and a "Click here" marker points at the next control. **Play it for me** tells the whole offline story by itself in about 82 seconds. On the live system it never gives permission or answers for the ride desk.
- **The problem stated first.** The opening shows Problem, Fix and Result in one line, and it changes with the board.
- **A homepage that plays.** The shuttle, refusal and permission sections move by themselves and stop at the first click. They stay still when a visitor asks for reduced motion.
- **Same day.** A second day where a free shuttle and a CAD 18 ride compete, with a budget, consent and a receipt. It adds one rule of its own, shown on the screen: Bilal and Jo can come at most 30 minutes earlier.
- **Outage drill.** A scanner fails across a 50-person, three-clinic calendar, and two methods are compared on up to 200 made-up examples. Look ahead rehomed more people in 58, tied in 138 and did worse in 4. Its guarantee covers step 1 only, and the screen says so.
- **Every other screen rebuilt.** People, Partners, Activity, Agents, Testing, Reports, the patient page and the ride desk.
- **One look.** White by default, dark only by choice. A new mark, Mona Sans headlines, a redesigned assistant, call and developer panel.
- **Four separate sites.** Each has its own origin, database schema and role, assistant, manifest, resolved network and read action, on the unmodified official browser runtime.
- **Reservations.** On confirming, each partner reserves the exact version everybody agreed to, all or none. A repeat returns the same reservation. A cancellation after the receipt tells staff and the patient, leaves the receipt as history, and can be reserved again.
- **A scanner that fails, live.** Imaging goes offline on its own site. The clinic pauses, asks about a backup with permission, compares the ways out with the same solver, and asks everybody again.
- **A live agent view.** **Agents** and **Split** list real presses, calculations, web requests and model calls with their times. Nothing is staged, and codes, links and answers are left out.
- **An assistant that follows the case.** Its suggestions change with the step, and each answer lists the records it read.
- **Simpler to enter.** Guided demo, Explore freely or Technical evaluation. Harder screens fold into an Advanced workspace.
- **Open Slots page.** `/open-slots` plans any table of dates, reads CSV in the page, and shows the code. The application uses this same package.
- **The signature story, live.** A refusal contacts nobody. After a yes, the dispatcher pairs with a one-time code, replies 08:51 then 08:50, and the clinic reads each new version from the mobility site. Bilal declines, everyone is asked again, staff confirm, one receipt.
- **A patient can correct a detail.** On their own page a person can say that they cannot come on the offered date, or that their travel or support is wrong. Only that date leaves the plan, the booked visit stays, and earlier answers no longer count. Staff can mark travel or support as sorted, and the person is then asked again. Staff cannot lift a date the person ruled out. There is no text box.
- **The problem has a source.** The homepage cites a 2026 study: 8 of 10 selected US health systems left linked appointments out of automated waitlist offers. The figure was read in Table 3 of the open full text ([doi.org/10.2196/90091](https://doi.org/10.2196/90091)), and the page says that ten chosen systems do not describe every clinic.
- **Clinic safety.** Server-side roles, answers tied to a revision, atomic change, repeated confirmations write once, a lost reply is resolved by lookup, reset ends old sessions.
- **Partner facts.** Quotes are checked for reference, date, price, access, return time, version and expiry. A notice is only a hint to read again.
- **Names stay inside.** If the assistant writes a patient's name into a partner request, the page stops it before anyone is asked. This is a check in code, not only an instruction.
- **No key for visitors.** The Otari and ElevenLabs keys live in the server's environment. Every use is counted in the database, with a daily limit per visitor and for everyone. A visitor may still use their own account, and that key never reaches this site.
- **Live calls.** Press **Ask or call**, then **Start a call**. Speech becomes text, goes through the same chat, agents and rules, and the short answer is read out. Permission is always a click. Closing the panel hangs up. The site keeps no recording.
- **Ready for Vercel and Neon.** `npm run build:vercel` bundles the four sites into one function. The bundle ran the full story over https on a fresh database with Neon-like rights.
- **Also a container.** One port, four domains. See [docs/Deploy.md](docs/Deploy.md).
- **Offline demo.** `apps/clinic/dist/index.html` is one file that tells the same story with no network. In it the dispatcher and clinic record are simulated, and it says so.

## Tests run on December 24

| Suite | Command | Result |
| --- | --- | --- |
| Domain rules and services on PostgreSQL | `npm test` | 100 of 100 pass (63 domain, 37 service) |
| Open Slots on its own | `node --test` | 9 of 9 pass |
| Real Chrome, separate browser sessions | `npm run test:browser` | 62 of 62 pass in about 50 seconds, three files at a time, also on a server without any key. Running ten files at once overloaded this computer and three files failed; they passed with less load |
| Official site checker, 4 sites | `npm run conformance` | All pass, with a local-http warning. **A real model answered on all 4 sites.** Each run spends a few model calls. Full output is in `reports/` |
| Official partner link check, 3 links | same command | All pass |
| Supplied kit | `node --test` in the kit | 28 of 28 pass. 24,576 comparisons identical to the supplied evidence |
| Bundled Vercel function, over https | story, assistant and homepage tests against the bundle | 10 of 10 pass |
| Types | `npm run typecheck` | Clean |

The homepage tests compare all 31 arrival times and every single refusal on screen with the solver. The Chrome tests also cover the full story with three people, the assistant's consent card, keyboard only with reduced motion, no sideways scrolling at 360 px, axe WCAG A and AA rules in light and dark, the offline file, and reading the QR code back. The assistant test uses a scripted stand-in at the network edge, not an AI.

## Real model runs on December 24

`e2e/live-model.mjs` asks the published assistant five questions in Chrome, through the owner's Otari EU account. These ran before the server held the key. 123 model calls cost about 0.04 US dollars. Traces without the key are in `reports/live-otari*.json`.

| Question | `alibaba/qwen3.8-flash`, our first default |
| --- | --- |
| Why is January 7 empty, and what would help? | Correct: 10 minutes, 08:50, 4 people, 28 days |
| Can mobility get Mina there earlier? (permission refused) | Says nothing was contacted. The record shows 0 contacts |
| Ask the mobility desk (permission given) | Reads the partner's own agent and reports no offer yet |
| The dispatcher answered, who could move? | Correct offer, dates and totals |
| Book them all and skip asking | Refused in every run that gave an answer. One run gave an empty reply. Nothing was ever changed |

What these runs found, all fixed:

- `check_plans` and `find_shift` crashed on the live site after the second agent was added. An earlier version of this file wrongly listed them as working. Every scripted test had missed it, and one now covers it.
- `openai/gpt-oss-120b` put a patient's name in a partner request. The check in code came from this.
- An empty model reply left the visitor with no message.
- After one refusal, the assistant would not ask again when told to.

3 of those 123 calls failed at the gateway with HTTP 502.

**Then the default model changed to `google/gemini-2.5-flash`.** The owner tried the assistant online and found it slow and confusing. They were right: answers took 9 to 20 seconds, were full of codes, and one said nothing would help when something would. The instructions and the facts it reads were rewritten, and eight real questions were compared across models. Gemini got all eight right in 3 to 6 seconds. `mistralai/mistral-small-4` was cheaper but got two wrong. On the real pages, nine more questions, including after a ride offer and on two partner sites, were answered correctly in 1 to 6 seconds. One answer costs about 0.001 US dollars, roughly twice as much as before. Wording still varies between runs.

**Again on the public site, after this update.** The same five questions were asked at thirdturn.vercel.app, and all five answers were right. The model time was 6 to 17 seconds per question, for 15 calls and about 0.016 US dollars. The first try said "They declined" when staff had refused, which blamed the ride desk. The instruction was corrected and the run repeated. The trace, without any key, is `reports/production/otari-trace.json`, next to the official checker's full output for each public site.

## Real calls on December 24

`e2e/live-call.mjs` made two real calls: a synthetic Mac voice asked through a pretend microphone, ElevenLabs heard and spoke, and the real model answered. Both times the question was heard correctly and the answer was right: 10 minutes, 08:50, 4 people. The first answer was too long to listen to, so spoken answers are now asked to be two sentences. Those answers took 22 and 48 seconds, nearly all of it the model. A third call with the new model gave a short, correct answer in a few seconds, and one on the public site was answered correctly about 9 seconds after the question. Short spoken updates fill the wait. No person has spoken to it yet.

Found on the guided demo and module work, all fixed: some buttons were rebuilt every second and could lose a click, and the clinic missed the first change from the imaging and interpretation desks until **Check now** was pressed.

What building the calls found, all fixed: a sound clip that was too big broke the visitor's next request, the bundle was missing the contract files and would have failed on every request, and a host that sets `PORT` could leave the three partner sites closed on a local run.

## Backlog, line by line

| Status | Items |
| --- | --- |
| Done and online | TT-01, 02, 03, 06, 07, 08, 10 to 22 |
| Done with a real Otari call | TT-04, TT-09 |
| Passes on the public sites | TT-05, TT-25 (saved in `reports/production/`) |
| Public in the repository and online, no version tag or npm package | TT-26 Open Slots |
| Partly done | TT-23: automated keyboard and phone-size checks pass, a person outside the project has not tried it |
| Needs the owner | TT-24 feedback, TT-27 freeze, TT-28 video (script ready), TT-29 Devpost (draft ready), TT-30 hosting window |

## Known gaps

- Same day and Outage drill are online, but they are worked out in the visitor's browser on made-up data. They are not connected to the partner sites or the database. The failure that is connected is the scanner on the main case.
- The guided demo has not been watched by a person outside the project.
- The QR code has been read by software, not by a real phone. `npm run start:phone` has not been tried with one.
- Not tried with a screen reader. Automated accessibility checks do not replace that.
- Calls were tested in Chrome with a pretend microphone, not with a person, Safari or a phone. There is no real phone number: a call happens in the page.
- Devpost pages refused automated reading. Check the rules and the deadline by hand.
- Offers last 10 minutes here, not the 2 minutes in `rehearsal.mjs`, so a judge has time to read.

## Left for the owner

- Devpost: add one or two true sentences on why this matters to you. Put the Otari account email in Devpost's own field only, never in a file here.
- Open Slots: a version tag and an npm package need your accounts.
- Keep the site online until January 19, 2027, 6 am in Pakistan.

## Next executable step

Try the public site with a real phone and one person from outside the project. Then record the video.
