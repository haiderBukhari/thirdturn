# Devpost draft

Every line below describes something that was run. Items marked OWNER need you.

**Name:** ThirdTurn
**Tagline:** One cancelled visit, ten minutes, and four people who could come sooner.

## Inspiration
A cancelled clinic date is rarely filled by the person who needs it, because a visit is more than a slot. It needs a scan, a specialist, sometimes an interpreter, and a ride that arrives on time. Each belongs to a different organization.
OWNER: add one or two true sentences on why this matters to you.

## What it does
ThirdTurn finds the smallest change that would make an open date usable, asks the partner who can make it, and offers a chain of earlier dates. In the demo a shuttle arrives at 09:00 for an 08:50 check-in. Ten minutes would help four people. The dispatcher changes the ride on their own website, and the clinic reads the new version with permission. One person declines, the plan is recalculated, and three people still come 28 days sooner in total. Staff confirm, and the clinic keeps one receipt.

Staff can type a question or start a live call and simply ask. The voice uses the same agents and the same limits as the chat. It can explain, and it cannot book, approve or give permission.

## How we built it
Four websites publish their own agents on the official agentic web runtime, unmodified. The clinic has two agents: one talks with staff, one only reads calculated results. Mobility, imaging and interpretation each publish one read. A visitor approves every partner contact on a card that shows the exact text. Two independent solvers must agree on each plan. PostgreSQL gives each site its own schema and role and rejects a double booking on its own. ElevenLabs turns speech into text and answers into speech. React, TypeScript and Node, built to run as one Vercel Function with a Neon database. OWNER: confirm once deployed.

## Challenges
Our real-model tests found what scripted tests missed. One model wrote a patient's name into a request to a partner although its instructions forbade it. We moved that rule from the prompt into code: such a request is now stopped before anyone is asked to approve it.

## Accomplishments
- The official checker passes on all four sites. OWNER: rerun on the public addresses with a real key before claiming it here.
- A refusal is a first-class outcome. It sends nothing, asks for no reason and protects the booking.
- Twenty confirmations at the same moment produce one change.

## What we learned
Agents are good at reading and explaining. Counting, consent and booking belong to code and people.

## What's next
Test the workflow with clinic coordinators. No clinic has used this yet, and we make no claim about health outcomes.

## Otari
Hosted Otari runs every answer. The site pays through its own server, so judges need no key, and a daily limit protects the account. Visitors can switch to their own account.
**Difficulty and suggestion:** While testing the default model through the EU gateway, about 3 of 120 calls failed with HTTP 502 and only the text "All upstream providers failed". The error could name the model that is down and say when to try again, so an app can tell the visitor something useful.
OWNER: put your Otari account email in Devpost's own field only, never in this file.

## Community tool, only after it is public
> We released ThirdTurn Open Slots, a JavaScript library that finds a voluntary chain of earlier dates after a cancellation. It runs locally without an AI key and includes working examples for specialty clinics, repair queues and university interviews, plus automated tests.

OWNER: add the public link, or remove this section.
