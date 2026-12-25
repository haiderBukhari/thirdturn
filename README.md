<p align="center">
  <img src="submission/screenshots/0-homepage.png" alt="ThirdTurn homepage: What could ten minutes change? A shuttle arriving at 08:50 lets Mina, Bilal, Jo and Noor each come seven days sooner." width="100%">
</p>

# ThirdTurn

[![CI](https://github.com/haiderBukhari/thirdturn/actions/workflows/ci.yml/badge.svg)](https://github.com/haiderBukhari/thirdturn/actions/workflows/ci.yml)

**One cancelled clinic visit can help several people. ThirdTurn finds the smallest change that makes it possible, asks permission, and moves people earlier only if each of them agrees.**

**Try it: [thirdturn.vercel.app](https://thirdturn.vercel.app)**, go straight to [the clinic desk](https://thirdturn.vercel.app/app), or plan your own dates with [Open Slots](https://thirdturn.vercel.app/open-slots). No account or key is needed, and all data is synthetic.

An entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), built on the official [agentic web runtime](https://github.com/cognizant-ai-labs/agentic-web). It is scheduling support with made-up people and dates, never medical advice.

**Four independent websites. Four published networks. Five agents.**

[The problem](#the-problem) · [See it work](#see-it-work) · [Architecture](#architecture) · [Agents](#the-agents) · [Safety](#safety-rules-kept-in-code) · [Run it](#run-it) · [Tests](#tests) · [What works today](#what-works-today)

## The problem

A patient cancels January 7. The scan and the specialist are free, and Mina is ready to take the date. But Mina's shuttle arrives at 09:00, and check-in closes at 08:50. Ten minutes late, so the whole date is wasted.

A visit is more than an empty slot. It needs a ride, a scanner, a specialist and sometimes an interpreter, and each one belongs to a different organization with its own website. Nobody sees the whole picture.

![Three calendars. At 09:00 nobody can come. At 08:50 four people come 28 days sooner in total. When Bilal says no, three people still come 28 days sooner in total.](docs/images/story.png)

ThirdTurn tests every arrival minute from 09:00 back to 08:30 and finds that **ten minutes is enough**. Mina takes January 7, Bilal takes Mina's date, and so on down the line. If somebody says no, or says one date or detail is wrong for them, their booked date is safe, and the plan is worked out again around them.

## See it work

![The guided demo playing by itself: find the smallest change, ask permission, a reply that is one minute late, a reply that fits, Bilal declining, three people accepting, and one receipt.](docs/images/demo.gif)

The guided demo above plays by itself in the offline version, where the ride desk is simulated. It is shown here 2.6 times faster.

<table>
  <tr>
    <td width="50%" valign="top"><img src="submission/screenshots/1-blocked.png" alt="The opening screen states the problem, the fix and the result, with a Click here marker on the next button"><br><b>1. The problem.</b> One line says what is wrong, what would fix it and who it helps.</td>
    <td width="50%" valign="top"><img src="submission/screenshots/2-permission.png" alt="The permission panel lists exactly what would be sent"><br><b>2. Permission.</b> Staff see exactly what would be sent before anything leaves.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="submission/screenshots/4-after-a-refusal.png" alt="The plan after Bilal declines"><br><b>3. A refusal.</b> Bilal keeps January 21. Nobody asks why.</td>
    <td width="50%" valign="top"><img src="submission/screenshots/5-receipt.png" alt="The receipt after staff confirm"><br><b>4. One receipt.</b> Confirming twice changes nothing the second time.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="submission/screenshots/9-ride-withdrawn.png" alt="The ride desk cancelled after the receipt. The dates stand and staff arrange the ride again"><br><b>5. When a promise breaks.</b> The ride desk cancels later. Staff and Mina are told, and no date moves by itself.</td>
    <td width="50%" valign="top"><img src="submission/screenshots/10-what-really-ran.png" alt="Split view: the clinic above, and below it a list of real presses, calculations and web requests with their times"><br><b>6. What really ran.</b> Every press, calculation, web request and model call, with its real time and content.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="submission/screenshots/7-same-day.png" alt="Same day: a free shuttle compared with a CAD 18 ride"><br><b>Same day.</b> A free shuttle that moves others, or a paid ride that moves nobody.</td>
    <td width="50%" valign="top"><img src="submission/screenshots/8-outage-drill.png" alt="Outage drill: a scanner fails across three clinics"><br><b>Outage drill.</b> A scanner fails, and six people need new dates.</td>
  </tr>
</table>

### Every screen

| Screen | What it is for |
| --- | --- |
| **Homepage** (`/`) | Move the shuttle and watch four appointments follow. It uses the same scheduling code as the application |
| **Openings** (`/app`) | The main story: problem, fix, permission, reply, answers, confirmation |
| **People** | Who is booked, who could move, and who has answered |
| **Agents** and **Split** view | A live list of what really ran, next to the clinic |
| **Partners** | What each partner was asked, what left the clinic, and what came back |
| **Activity** | Everything that happened and who allowed it, with search and export |
| **Same day** and **Outage drill** | Two harder cases with their own rules |
| **Agent explorer** | Which agent may ask which, and its tools and limits |
| **Testing** | 22 checks that run again in your own browser |
| **Reports** | Three ways to fill a date, played side by side |
| **Patient page** (`/patient`) | One person, their own two dates, and two equal answers |
| **Ride, scan and language desks** (`/desk`) | Separate websites where each partner answers, and can take a promise back |
| **Open Slots** (`/open-slots`) | The scheduling library alone, for any table of dates |

## Architecture

![Architecture. The clinic site and three partner sites run in the browser with a staff permission gate between them. One server function answers for four addresses. PostgreSQL gives each site its own schema and role. Otari and ElevenLabs are reached only from the server.](docs/images/architecture.png)

- **Four real origins.** Clinic, mobility, imaging and interpretation each have their own address, agent, session and data. Code for one site cannot read another site's tables, because the database role forbids it.
- **Agents read. Code decides. People consent.** The assistant explains what the code worked out. It has no tool that can book, approve or refuse.
- **One server function.** It picks the site from the address, so four websites run as one deployment.

### How one question travels

![Sequence. Staff ask for the smallest change. The clinic asks permission. After a yes it sends one question without names. The dispatcher offers 08:50. The clinic reads the offer at its source, asks each patient, and staff confirm once for one receipt.](docs/images/request.png)

A partner's notice is only a hint that something changed. The clinic then reads the fact from the partner's own address and checks the reference, date, price, access, version and expiry before using it.

### The life of an opening

![States. Blocked, found, asking, waiting, voting, ready, done. Staff can refuse and ask again. An 08:51 offer is too late. A person who says no leads to a new plan, and the others are asked again. A lost reply is looked up.](docs/images/life.png)

Any real change makes a new revision, and every earlier yes stops counting. People are asked again about the exact plan they would get.

### When a partner takes it back

An offer is not a reservation. When staff confirm, the clinic first asks each partner to reserve the exact version everybody agreed to. All of them say yes, or nothing is booked. If the clinic's own write then fails, the reservations are released.

| What happens | What the clinic does |
| --- | --- |
| The ride is cancelled after the receipt | Tells staff and Mina. The dates and the receipt stand. Staff reserve a new reply, or record that they arranged it another way |
| The scanner goes offline before confirming | Pauses the plan and shows who is affected. With permission it asks about a backup scanner, then compares the ways out by people, days and cost |
| Staff pick a way out | It is a new revision, so everybody affected is asked again |

### Stored data

```mermaid
erDiagram
  ROOMS ||--|{ VISITS : "holds bookings"
  ROOMS ||--o{ PROPOSALS : "one per revision"
  ROOMS ||--o{ DECISIONS : "yes or no, per revision"
  ROOMS ||--o| OPERATIONS : "at most one change"
  ROOMS ||--o{ EVENTS : "activity log"
  ROOMS ||--o{ PATIENT_LINKS : "one person each"
  REQUESTS ||--o{ FACTS : "added, never edited"
  REQUESTS ||--o{ INVITES : "one-time code"
  REQUESTS ||--o{ RESERVATIONS : "one active at a time"
  REQUESTS ||--o{ SESSIONS : "desk sign-in"
```

The first six tables belong to the clinic. The last group exists three times, once for each partner. The database itself refuses two visits on one date, a move to a later date, and a second change to the same opening.

## The agents

| Site | Agent | Reads with | Cannot |
| --- | --- | --- | --- |
| Clinic | `clinic_desk` | `read_case`, `read_person`, `read_history`, `read_receipt`, `try_idea`, `suggest_ideas`, `open_screen` | Book, approve, press a button, or contact a partner without a yes |
| Clinic | `plan_reader` | `check_plans`, `find_shift` | Work out a plan itself. It reads the calculated one |
| Mobility | `dispatch_reader`, in network `ride_agent` | `read_ride_offer` | Book or change a ride |
| Imaging | `scan_reader`, in network `scan_agent` | `read_scan_window` | Change the scanner's schedule |
| Interpretation | `coverage_reader`, in network `language_agent` | `read_coverage` | Change interpreter hours |

Each site publishes its agent with the official manifest and network files, on the unmodified runtime in [`vendor/agentic-web`](vendor/agentic-web). The clinic accepts only its three named partners.

**What you can ask.** Why something is blocked, what would fix it, ideas for the case, any what-if ("What if Noor says no?"), one patient, what happened so far, a short draft, or "Show me the next button". The numbers in the card under an answer come from the scheduling code, not from the model. Nothing a question does is saved or sent.

**Whose AI answers.** The free AI is the default. This site pays for it, and it is limited: 1,500 model calls a day for everyone, 150 for one visitor and 40 a minute. One question uses about 2 to 6. When a limit is reached, the chat says so, offers **Use my own key**, and the page keeps working without the AI. Under **Change AI** a visitor can use their own provider, key and model, test the key, go back to the free AI, or forget the key. That key stays in the browser and goes straight to the provider. Our server refuses any request that carries one, so it is never mixed with ours.

**Ask by typing or by voice.** Press **Ask or call**. A call turns speech into text, uses the same agents and the same limits, and reads the answer aloud. Permission is always a click, never a spoken word.

### How the plan is worked out

1. List the earlier dates each person can really use: clearance, ride, scanner, interpreter and caregiver.
2. Search every complete chain. Move the most people first, then save the most days.
3. Solve it again with [Open Slots](ThirdTurn-Open-Slots), a separate library in this repository. If the two disagree, no plan is shown.
4. Repeat for each minute from 0 to 30 earlier, and keep the smallest change that helps the most people.

## Safety rules, kept in code

| Rule | How it is kept |
| --- | --- |
| A no sends nothing | The server refuses to contact a partner without a stored yes |
| No names leave the clinic | A request that names a patient is stopped before anyone is asked to approve it |
| Only the partner changes its own fact | A one-time code opens one desk for one question |
| A yes covers one exact plan | Answers are tied to a revision and stop counting when it changes |
| One change, even if the network fails | Repeating a confirmation returns the same receipt. A lost reply is looked up, never sent again blindly |
| No reason for a refusal | The page never asks, so nothing is stored |
| Keys stay on the server | Every use is counted, with a daily limit for each visitor and for everyone |
| Visitors never see each other | Everyone gets their own room, and **Reset** ends every old session and link |

## Run it

You need Node 24, the PostgreSQL 16 command-line tools, and Google Chrome for the browser tests.

```sh
git clone https://github.com/haiderBukhari/thirdturn.git
cd thirdturn
npm install
npm run build
npm start
```

| Site | Local address |
| --- | --- |
| Clinic homepage | http://127.0.0.1:8180 |
| Clinic application | http://127.0.0.1:8180/app |
| Mobility | http://localhost:8181 |
| Imaging | http://[::1]:8183 |
| Interpretation | http://[::1]:8184 |

`npm start` makes a private database inside this folder and touches no other PostgreSQL. Stop it with `npm run db:stop`.

**No server?** After the build, open `apps/clinic/dist/index.html`. It is one file that tells the whole story offline.

### Turn on the assistant and calls

Everything else works without keys. To add the assistant and voice, copy the example and fill it in:

```sh
cp .env.example .env
```

| Variable | Needed for |
| --- | --- |
| `OTARI_API_KEY` | The AI assistant. Without it, a visitor can still use their own account |
| `ELEVENLABS_API_KEY` | Live calls. Without it, the call button is hidden |
| `TT_SECRET` | Signing calls between the four sites. Required online |
| `CLINIC_ORIGIN`, `MOBILITY_ORIGIN`, `IMAGING_ORIGIN`, `LANGUAGE_ORIGIN` | The four public addresses. Online only |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | An outside database, such as Neon. Online only |

Daily limits and other settings are in [`.env.example`](.env.example).

### Put it online

The four sites run as one Vercel Function with a Neon database, or as one container from the [`Dockerfile`](Dockerfile). Follow [docs/Deploy.md](docs/Deploy.md).

## Tests

Results from December 25, 2026, on one computer:

| What | Command | Result |
| --- | --- | --- |
| Scheduling rules and server, on real PostgreSQL | `npm test` | 105 of 105 pass |
| Everything a person does, in real Chrome | `npm run test:browser` | 70 of 70 pass |
| Open Slots on its own | `node --test` in its folder | 9 of 9 pass |
| Types | `npm run typecheck` | No errors |
| Official challenge checker, 4 sites and 3 partner links | `npm run conformance` | All pass, with a real model answer on every site. It warns that local addresses are not HTTPS. The same check on the public sites is saved in [`reports/production`](reports/production) |

[GitHub Actions](https://github.com/haiderBukhari/thirdturn/actions/workflows/ci.yml) runs all of this on every push without a key, so there the checker asks no model and says so.

The browser tests use separate browser sessions for staff, the dispatcher and a patient. They cover keyboard-only use, phone sizes, light and dark, and automated accessibility rules. The challenge checker needs the sites running, and it spends a few model calls if a key is set.

Every result, and what we fixed after real model runs, is in [STATUS.md](STATUS.md).

## What works today

- **Four separate websites** that read each other's facts, each with its own address, agent and data
- **Scheduling worked out live** on every screen. For the main plan, two solvers must agree
- **A real AI model and real speech**, through Otari and ElevenLabs
- **Permission, answers, reservations and receipts** stored in PostgreSQL
- **Online now.** The official checker and the full story pass on the public sites
- **Two extra cases**, Same day and Outage drill, that run entirely in your browser

This is a demo. The people, clinics, partners, dates and bookings are invented, so you can play every role and press anything. An AI answer usually takes 2 to 7 seconds.

## Find your way around

```text
apps/clinic/                Homepage, application, patient page and offline demo
apps/partner/               One small app, used by all three partner sites
packages/domain/            Rules, solvers, room logic and the agents' read tools
packages/ui/                Shared components and styles
services/                   The server for all four sites, and the AI and voice routes
sites/                      What each site publishes: agents, tools and links
db/schema.sql               One schema and one role for each site
ThirdTurn-Engineering-Kit/  The first solver, data contracts and evidence
ThirdTurn-Open-Slots/       The standalone scheduling library, used by the application
vendor/agentic-web/         Official runtime and checker, unmodified
e2e/                        Tests in real Chrome
reports/production/         The official checker's output on the public sites
.github/workflows/          The same checks on every push
docs/                       Deployment guide and the pictures on this page
submission/                 Notes for judges, video script and screenshots
```

**Built with** React, TypeScript, Vite, Motion, Node, PostgreSQL, Otari and ElevenLabs.

**Read more:** [Notes for judges](submission/Judge-instructions.md) · [Status and test results](STATUS.md) · [Plan](PLAN.md) · [Put it online](docs/Deploy.md)

The pictures are made from code. Draw them again with `node scripts/readme-images.mjs`, and record the animation with `node scripts/readme-demo.mjs`.

## License

[MIT](LICENSE). Vendored and embedded work keeps its own license, listed in [THIRD-PARTY.md](THIRD-PARTY.md).
