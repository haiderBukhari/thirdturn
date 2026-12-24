# ThirdTurn engineering kit

Use this repository to check the logic before building the four websites. Start with [the illustrated guide’s editable text](Blueprint.md), the [integration guide](build/Integration.md) and the [implementation backlog](build/Backlog.csv).

## Otari and the public tool

[Mozilla Otari](otari/README.md) is the selected default LLM router for the proposed multi-site product. This kit now includes a browser test harness for one real, user-authorized call with a local key. Tests use a simulated gateway. Start the harness from this directory.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the local test](http://127.0.0.1:8080/otari/) on the same computer. No account email belongs in code. Only a live request uses credit. [Open Slots](community/open-slots/README.md) is the standalone library called by the browser test. The [release checklist](build/Release.md) separates live verification from local tests and sharing from packaging.

## Run the offline checks

Node.js 22 or newer. The JavaScript uses only platform features and built-in modules. It requires no key, server, database, patient records or package install.

```sh
node engine/demo.mjs
node engine/check.mjs
node --test engine/evidence.test.mjs engine/rehearsal.test.mjs otari/gateway.test.mjs community/open-slots/open-slots.test.mjs
```

The optional Python schema suite uses Python 3.10 or later with jsonschema 4 and format checkers. Run it in your own virtual environment.

```sh
python -m pip install "jsonschema[format]>=4.18,<5"
python contracts/check.py
```

The freeze time is January 4, 2027 at 15:00 UTC. All clinical times, service policies and people are fictional. Never put real patient information into the kit. These commands run a demonstration, exhaustive comparisons, simulated Otari tests and independent checks of evidence and approvals. This package has no external booking or medical decision function.

## What to change first

Open engine/demo.mjs. Change arrival from minute 530 to 531, or add Bilal to the declines array. Ask what happens if Jo cannot obtain language support on January 14. Restore the original inputs and try the opposite case. The package is deliberately small enough to audit in one sitting.

| Path | Role |
| --- | --- |
| engine/cascade.mjs | Browser-compatible solver for four people, an arrival sensitivity test and two baseline policies |
| engine/evidence.mjs | Application-level interpretation of prevalidated, independently sourced sample records. Assumes the other visit days are already cleared |
| engine/rehearsal.mjs | Standalone in-memory lifecycle rehearsal. It demonstrates approval invalidation, receipt lookup and idempotency in a single process |
| engine/check.mjs | Separate brute-force oracle for all ordered graphs plus named adversarial cases |
| contracts | JSON Schema 2020-12 documents and positive examples for ride request, ride offer, scan, language and decision |
| evidence | Frozen expected results, methodology and an additional example where total days and patient count disagree |
| build | Work packages, acceptance targets and planned browser integration |

## Limits and ownership

The solver and approval rehearsal are separate teaching modules. Use the evidence adapter before constructing a real proposal. The rehearsal assumes valid fixture facts for non-ride resources and caller-supplied identities and time. It cannot stand in for a protected API. The illustrative contracts require source authentication, semantic validation and expiry checks. The kit does not include a live browser agent, hosting, event relay, phone pairing, real reservations, clinical validation or a challenge conformance pass.

The main weekly scenario replaces the earlier lab as the recording focus. The within-day swap is a different exercise. Its three people, fares and slots never enter these results.

The standalone Open Slots directory carries an MIT license. Review licensing for the rest of the kit before publishing it. Review all reused dependencies under their own terms. Do not commit model keys, private screenshots or employer materials. For the public protocol files use the current official templates and version them with the deployed application.
