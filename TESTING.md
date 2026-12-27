# Verification record

On 27 December 2026, the upstream checker [passed the published site](submission/stage-one-public.txt) in scripted mode. It completed two turns with five simulated model requests, received a real job-reader result and declined a change before execution. Hosted model acceptance (P2) was skipped. The browser tests used clean profiles and synthetic cut lists.

| Layer | Result | Scope |
| --- | --- | --- |
| Geometry | 10 passing tests | Includes 250 seeded projects, exact fits, grain, kerf, finite stock, tampering and markup escaping |
| Browser | 11 passing checks | Desktop and mobile, real clicks, denied and approved changes, actual exports, second origin, policy checks and no unhandled page errors |
| Independent replay | Passed | 10 pieces and 17 cuts in the actual exported sample |
| Local language model | Passed for a stock read | Two streamed model requests with a real website_read_job receipt between them |
| Upstream checker | PASS over public HTTPS, on loopback and with a delayed start | Scripted model. Loopback HTTP gave the expected HTTPS warning |

[Browser output](submission/browser-checks.txt) · [Loopback](submission/stage-one.txt) · [Delayed start](submission/stage-one-delayed.txt) · [Local model screenshot](submission/08-local-model.png)

## Reproduce

Use Node.js 22 or newer. Run these from the repository root.

~~~sh
npm ci
npx playwright install chromium
node --test tests/solver.test.mjs
node tests/browser.mjs
node verify.mjs examples/record-console.json
~~~

The browser tests bind two ephemeral loopback ports and mirror the public deployment path. They hold the manifest request open to verify that the planner works while chat loads. They also check that the chat stays open across a settings reload, stays closed after Escape and offers a recovery button if its module fails to download.

The tests drive the real graph in deterministic mode and use a scripted inference fixture for a second agent network. A declined request leaves the other origin untouched. After approval, only the shared numeric quote is available. A separate test covers duplicate names, a cycle and an exhausted call budget.

## Specification and checker

The [challenge rules](https://cognizant-agenticweb.devpost.com/rules) fix the specification at the start of the submission period. The relevant [opening revision](https://github.com/cognizant-ai-labs/agentic-web/blob/e4a8727d5c6807233b8976f28494bbdac7bc1c6e/docs/worldwide_agentic_web_mvp_spec.md) contains MVP Profile 0.2. The bundled [reference runtime](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df/skills/agentify-website/runtime) and the [conformance checker](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df/conformance) come from the same later commit. The later specification at this commit is [Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/a5efcf59148eebb7f37a97874532f9f6d03637df/docs/worldwide_agentic_web_mvp_spec.md).

Start the app with `python3 serve.py 48294`. In a separate disposable directory run the upstream script with Chrome installed.

~~~sh
git clone https://github.com/cognizant-ai-labs/agentic-web.git
cd agentic-web
git checkout --detach a5efcf59148eebb7f37a97874532f9f6d03637df
node conformance/check_site.mjs http://127.0.0.1:48294/ --local-site --scripted-only
~~~

A second server on port 48295 mounted the files at `/offcut-network/site/`, disabled caching and delayed each response by 1.8 s for the manifest, 1.25 s for other JSON and 180 ms for the remaining files. The checker found the chat through its generic search on this slower run. Both runs completed two turns and declined the proposed change.

To repeat the same scripted check after deployment, omit the loopback exception.

~~~sh
node conformance/check_site.mjs https://dewforest.github.io/offcut-network/site/ --scripted-only
~~~

This mode uses the organizer's stand-in model. It verifies the published files, application boot, tool receipt, confirmation flow and routing of the checker's stand-in key. Its automatic conversation does not visit the two specialists. The separate browser suite follows their handoffs. A full organizer run may make a real provider request under the [upstream checker's instructions](https://github.com/cognizant-ai-labs/agentic-web/blob/a5efcf59148eebb7f37a97874532f9f6d03637df/conformance/README.md). These are development checks. The organizer makes the judging decision.

## Real model smoke test

The recorded model is [Qwen3-0.6B, MLX 4-bit](https://huggingface.co/mlx-community/Qwen3-0.6B-4bit/tree/73e3e38d981303bc594367cd910ea6eb48349da8), served on loopback by mlx-lm 0.32.2 at temperature zero, thinking disabled. The video uses the local display alias **local/bench-model**. Model weights are separate from the application.

The video and model screenshot show the earlier chat dialog. After recording, chat moved into a panel above the planner so it can stay open while settings reload. The export button now reads **Export files**. The stock reader, comparison, confirmation and exported formats are unchanged.

For an optional repeat on a compatible machine, serve the site on 127.0.0.1 port 48124 and a local OpenAI-compatible tool-calling endpoint on port 48126. The test blocks external requests, uses a non-secret loopback marker, and accepts a model ID argument. If using a local MLX installation with downloaded weights, an example server invocation is below.

~~~sh
python3 -m mlx_lm server --model ./model --host 127.0.0.1 --port 48126 --allowed-origins http://127.0.0.1:48124 --temp 0 --max-tokens 430 --chat-template-args '{"enable_thinking":false}'
~~~

~~~sh
node tests/local-model.mjs default_model
~~~

The browser submitted a stock question, received a tool call, executed the real job reader, sent the receipt to the local model and displayed 2440 mm, 1220 mm and $84. The same prompt was tested through the settings panel and chat in the video. A small model can miss a tool or confuse part and sheet dimensions on other prompts. The reliable decision path is the directly computed comparison and approval receipt. No provider other than this isolated local model was tested with a real credential.
