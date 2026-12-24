# Browser integration with Mozilla Otari

## What is connected

The gateway module sends one user-approved chat-completions request directly to the hosted Otari region. The model chooses a read-only tool. Its prompt contains one fixed question with tool definitions. The current schedule, names, refusals and date arithmetic stay in JavaScript. The browser checks the selection, runs the solver and shows its verified output. The adapter uses a bounded single tool-selection step. No appointment is written. This harness demonstrates the model-routing layer and does not include the full competition network or a deployed peer.

Run the offline gateway tests with Node.js 22 or newer from the kit root.

```sh
node --test otari/gateway.test.mjs
```

All automated gateway tests use an injected fake transport. A passing test cannot establish real Otari usage.

## Test an actual hosted request

1. Serve only this kit from a temporary local folder. From its root run the following command.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

2. Open [the local page](http://127.0.0.1:8080/otari/) in your browser. Choose the minimum change question and 09:00. The local comparison should give ten minutes. It sends nothing.
3. In your own [Otari account](https://otari.ai/), use a short-lived key with a low spending limit. Check current tool support for the model. The initial suggestion is the one in the challenge guide. Enter the key only in the local page’s password field. Never send it to the team chat, a Git commit, a form or a recording.
4. Review the displayed gateway domain. A key with the EU prefix routes to the EU service. The button explicitly authorizes one metered call. The application clears the input and does not persist the key. The prompt, tool selection and API request are handled by the selected gateway. The browser and gateway are outside the guarantees of the local application.
5. Check the returned action, status and proposed result. If the response has no valid function call, no result is accepted. There is no hidden fallback. Check the matching usage in the account dashboard. Repeat deliberately only if needed. To test a second case, select 08:50, the current-plan question and the refusal option. Expect three proposed moves.
6. Close the page, stop the local server and revoke temporary credentials when finished. Never use the simple Python server as public hosting.

## Actual challenge site

- The fragment in this directory contains only router fields from the reference example. Merge those fields into a valid clinic manifest. Do not replace a full manifest with this fragment. Set a tool-capable default model in the reference network/settings. Use the upstream provider panel to retain user control, including the correct region and alternate compatible providers.
- The live page must run its published network through the official browser runtime or a conforming implementation. Use the same calculation functions as registered site reads. Do not make a second nested call through this test adapter when the reference runtime is already making a request.
- After consent, an imported partner's model calls use the caller’s active router. Provider-owned actions run at the provider. Never send the visitor's key to the clinic API, partner sites, tool arguments or traces. Clinical decisions and writes are never delegated to the model.
- On the deployed URL use the entrant's own hosted Otari account for a real end-to-end run. Link the two read tools to the published network, verify a changing partner response and compare the result with the solver. Check the upstream Stage 1 report for skipped calls. Its normal local checker variables are CONFORMANCE_OTARI_API_KEY for US or CONFORMANCE_OTARI_EU_API_KEY for EU. Supply them outside code. See [the release checklist](../build/Release.md).

## What to record privately

Capture one real run's time, region, model, tool name, final state and a brief usability note. Check the matching request or usage entry in the dashboard. Keep keys, account email, raw requests and browser profiles out of the public project. The email goes in the designated Devpost field only.

## References

- [Challenge’s Otari guide](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/otari.md)
- [Example manifest](https://github.com/cognizant-ai-labs/agentic-web/blob/main/examples/marrow_point_pizza_agentified/agent-manifest.json)
- [Official checker](https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md)
- [Mozilla’s OpenCode integration article](https://blog.mozilla.ai/use-the-otari-gateway-with-opencode/)
