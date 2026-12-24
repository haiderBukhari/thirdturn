# Release checklist for the two Devpost fields

## What has actually happened

- [x] Integrated a browser test with the hosted Otari routes and a safe local tool runner.
- [x] Tested US/EU routing, permission denial, refusal handling, rejected tool arguments and error handling with simulated gateway responses.
- [x] Packaged the reusable library with examples, test suite and MIT license.
- [ ] Verify real Otari account activity for the deployed product.
- [ ] Publish the standalone tool and check its public URL.

Otari is optional under the challenge rules. It is our chosen default. The additional tool is a voluntary community contribution evaluated under Potential Impact. Neither choice guarantees a prize.

## Otari evidence

- [ ] In the published clinic, confirm the actual browser network uses Otari by default and still allows another compatible router. Run the deployed site with a synthetic case. Retain a redacted trace and check the matching Otari usage.
- [ ] Test acceptance and denial on a partner action. Check that another origin does not see the model credential. Run the official checker with the proper regional variable. Confirm the real request was not skipped. A local solver result or mocked response cannot satisfy this step.
- [ ] Copy the exact email attached to the account used for this run into the designated Devpost field. Keep it out of screenshots, source and this checklist. Do not include an API key.
- [ ] Record an actual integration problem and a concrete improvement in one or two sentences. Use only experiences the entrant can confirm. If the following documentation conflict was confusing during your own setup, this wording is available.

> During browser setup, Mozilla’s OpenCode article showed /v1 while the challenge guide used /api/v1, which made the endpoint choice unclear. A shared browser example with a region selector and a copyable base URL would help.

The guides target different clients. The wording above describes a documentation discrepancy. It does not claim a failed call. Otherwise use the actual issue you saw, what it affected and one practical change.

## Community release

- [ ] Review the MIT license chosen for the new library and confirm rights to release. Publish only the clean community/open-slots folder as its own versioned release or publicly reachable repository path. Exclude the private checklist, browser keys, traces and unrelated files.
- [ ] Obtain the public source URL, ideally pinned to the tested tag. Open it in a signed-out browser, download a fresh copy and run node examples.mjs and node --test open-slots.test.mjs. Have a second developer try the workshop example if possible.
- [ ] Put the actual public link next to the tool description in the submission. If public release does not occur, remove claims that the tool has been shared. A private ZIP or a directory entry alone is insufficient evidence of reuse.
- [ ] The project video can show the key-free university example and the matching 08:50 clinic calculation. Restrict the demo to your own UI, synthetic data and material you can show. Do not expose secrets or unauthorized third-party marks.

Suggested text after publication

> We released ThirdTurn Open Slots, a JavaScript library that finds a voluntary chain of earlier dates after a cancellation. It runs locally without an AI key and includes working examples for specialty clinics, repair queues and university interviews, plus automated tests.

Append the public source link. Report the 16,384 synthetic checks only as software verification. The 5,000-move stress case is an independent test, not a live clinical deployment.

## Official guidance

[Submission requirements](https://cognizant-agenticweb.devpost.com/) · [Office hours](https://cognizant-agenticweb.devpost.com/updates/48335-office-hour-dec-17-summary-faq) · [Browser configuration](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/otari.md) · [Mozilla article](https://blog.mozilla.ai/use-the-otari-gateway-with-opencode/)
