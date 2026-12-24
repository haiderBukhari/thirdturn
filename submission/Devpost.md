# Devpost draft

**Name:** ThirdTurn
**Tagline:** One cancelled visit, ten minutes, and four people who could come sooner.

## Inspiration
A cancelled clinic date is rarely filled by the person who needs it, because a visit is more than a slot. It needs a scan, a specialist, sometimes an interpreter, and a ride that arrives on time. Each belongs to a different organization.

This is a known gap. A 2026 study in the Journal of Medical Internet Research looked at ten US health systems, chosen for how well their automated waitlists fill. Eight of the ten left out patients with linked appointments, such as a scan and a doctor's visit ([Table 3](https://doi.org/10.2196/90091)). Ten chosen systems do not describe every clinic.

## What it does
ThirdTurn finds the smallest change that would make an open date usable, asks the partner who can make it, and offers a chain of earlier dates. In the demo a shuttle arrives at 09:00 for an 08:50 check-in. Ten minutes would help four people. The dispatcher changes the ride on their own website, and the clinic reads the new version with permission. One person declines, the plan is recalculated, and three people still come 28 days sooner in total. Staff confirm, the partner reserves that exact offer, and the clinic keeps one receipt.

Plans also break after everybody agrees. If the ride desk cancels later, staff and that patient are told, the receipt stays as history, and the ride can be reserved again. If the scanner goes offline first, staff compare real ways out side by side, such as a backup scanner for CAD 18, and everybody is asked again.

Each person answers on a private page. They can accept, keep their visit, or say that a detail is wrong: the date, the ride or their support. That one date then leaves the plan, everyone else is worked out again, and the booked visit stays. There is no text box, so nobody can be asked to explain.

Staff can type a question or start a live call and simply ask. The voice uses the same agents and the same limits as the chat. It can explain, and it cannot book, approve or give permission.

## How we built it
Four websites publish their own agents on the official agentic web runtime, unmodified. That makes five agents in four networks. The clinic has two: one talks with staff, one only reads calculated results. Mobility, imaging and interpretation each publish one read. A visitor approves every partner contact on a card that shows the exact text. Two independent solvers must agree on each plan. PostgreSQL gives each site its own schema and role and rejects a double booking on its own. A live view lists each person's press, calculation, web request and model call as it happens, with its real time and content. Nothing in it is staged. ElevenLabs turns speech into text and answers into speech. React, TypeScript and Node, running as one Vercel Function with a Neon database at https://thirdturn.vercel.app.

## Challenges
Our real-model tests found what scripted tests missed. One model wrote a patient's name into a request to a partner although its instructions forbade it. We moved that rule from the prompt into code: such a request is now stopped before anyone is asked to approve it.

The first assistant online was also slow and full of codes. We rewrote its instructions and the facts it reads, compared models on the same eight questions, and changed the default. Answers now take about 1 to 7 seconds, and longer when a partner is asked.

## Accomplishments
- On December 24, 2026 the official checker passed on all four public sites and all three partner links, with a real model answering on each site.
- A refusal is a first-class outcome. It asks for no reason and protects the booking. If staff refuse a contact, nothing is sent.
- Twenty confirmations at the same moment produce one change.
- Partners reserve before the clinic books, all or none. If the clinic's own write fails, the reservations are released.

## What we learned
Agents are good at reading and explaining. Counting, consent and booking belong to code and people.

## What's next
Test the workflow with clinic coordinators. No clinic has used this yet, and we make no claim about health outcomes.

## Otari
Hosted Otari runs every answer. The site pays through its own server, so judges need no key, and a daily limit protects the account. Visitors can switch to their own account.
**Difficulty and suggestion:** While testing our first default model through the EU gateway, about 3 of 120 calls failed with HTTP 502 and only the text "All upstream providers failed". The error could name the model that is down and say when to try again, so an app can tell the visitor something useful.

## Community tool
> ThirdTurn Open Slots is a JavaScript library that finds a voluntary chain of earlier dates after a cancellation. It runs locally without an AI key, reads a simple CSV table, has TypeScript types, and includes working examples for specialty clinics, repair queues and university interviews, plus automated tests.

Try it: https://thirdturn.vercel.app/open-slots
Source: https://github.com/haiderBukhari/thirdturn/tree/main/ThirdTurn-Open-Slots
