# Offcut

**Can the wood on the rack save a trip for another sheet?** Offcut compares two ways to cut the same panels. It shows what fits on each board, checks every cut and asks before changing the plan.

[Open the planner](https://dewforest.github.io/offcut-network/site/) · [Try the partner tool](https://dewforest.github.io/offcut-network/site/partner/) · [Watch the 97-second preview](https://dewforest.github.io/offcut-network/watch/) · [YouTube preview](https://www.youtube.com/watch?v=xyQgdUwldIM) · [Read the verification notes](TESTING.md)

The [preview](watch/Offcut-narrated.mp4) pairs a real browser recording with AI-generated English speech and [timed captions](watch/Offcut-narrated.en.srt). The [original recording](submission/Offcut-demo.mp4) has captions only.

The [challenge page](https://cognizant-agenticweb.devpost.com/) requires the entrant to explain the project without AI-generated narration. The [official rules](https://cognizant-agenticweb.devpost.com/rules) recommend an entrant explanation in section 4. The [submission checklist](submission/Submission-checklist.md) reserves the final video field for a public YouTube recording with the entrant's own explanation.

![Record console layout after the reuse plan is approved](submission/03-layout.png)

## Try the sample in one minute

1. Open **Record console**. Ten panels need two 2440 × 1220 mm sheets at $84 each, with grain locked and a 3 mm kerf.
2. Choose **Find savings**. Expand **See agent calls** to inspect the actual handoffs. Choose **Cancel** to keep the first layout or **Confirm reuse plan** to switch.
3. Select **Offcut 1** to find the sides. Select **Offcut 2** to see both dividers. Return to **Sheet 1** and walk through **Cut order**.
4. Export a printable HTML packet, an ordered CSV or the complete plan in JSON. The [sample JSON](examples/record-console.json) is an actual browser export.
5. For a counterexample, reset the sample. Use **Material → Edit** to shorten the first offcut from 1320 to 1200 mm. Run the comparison again. The search still needs two new sheets.

| Sample estimate | New sheets | Saved offcuts used | Yield | Cuts | Sheet cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Buy fresh | 2 | 0 | 55.9% | 16 | $168 |
| Use the rack | 1 | 2 | 81.7% | 17 | $84 |

These numbers come from a synthetic project. Material yield divides finished panel area by the area of all stock used, including offcuts. Cost counts whole new sheets in USD. It excludes labor, tax and the historical cost of remnants.

## Run locally

Python 3 can serve the complete application. All runtime assets are included.

~~~sh
python3 serve.py
~~~

Open [the local workbench](http://127.0.0.1:48124/). No account, model key or build step is needed for the planner, agent comparison, partner quote or exports. Changes persist in this tab's session storage.

**Ask agent** opens an optional chat panel above the planner. The [recording](submission/Offcut-demo.mp4) shows the earlier pop-up. You can edit and export cuts while chat loads. Open the model settings, pick a supported provider or set a compatible router and tool-capable model, and use your own credentials. Saving settings reloads the page with chat still open.

The reference runtime saves profiles in browser storage. The selected provider receives messages and requested tool results, including dimensions and prices. Provider charges may apply. Use a trusted, separate origin when handling real credentials. The local comparison needs no provider.

## How the agents work

The [public manifest](site/agent-manifest.json) declares the [resolved network JSON](site/offcut.network.json), [link map](site/links.json), browser runtime, model route and action allowlist. Both paths load the same network in the browser.

| Agent | Responsibility | Direct capabilities |
| --- | --- | --- |
| bench_manager | Read the job, delegate and request approval | read_job, stock_scout, cut_auditor, adopt_plan |
| stock_scout | Compare stock and cost for this tab or a supplied cut list | compare_options, quote_parts |
| cut_auditor | Replay the selected layout and reconcile panel area | verify_layout |

**Find savings** supplies a deterministic routing policy to the browser engine. It issues real calls through the runtime registry, consumes the current revision and checks that the quote and verification agree. **Ask agent** uses the reference runtime's model-driven loop instead. The two paths share the project, solver and approval handler. The approval screen displays the target, revision, new layout and cost. The handler rejects stale revisions and rechecks geometry before changing session state. There is no purchase or machine-control capability.

## How the geometry works

[solver.js](site/solver.js) tries four part orderings and three ways to split free rectangles. Reuse also tries two stock preferences and keeps the fresh-only plan as a candidate. It ranks layouts by new sheets, then total stock area and cut count. This is a bounded heuristic. It can miss a feasible or better layout.

Each placement cuts a free rectangle all the way across in one or two steps. The verifier starts over from the original stock, replays each cut, checks the kerf, grain and labels, and matches every requested part exactly once. Every terminal rectangle must be either a part or a recorded remainder. The exported verifier runs without a browser, network or model.

~~~sh
node verify.mjs examples/record-console.json
~~~

The sample reconciles 3,329,600 mm² of panels, 46,560 mm² of kerf and 700,890 mm² of spare material to 4,077,050 mm² of stock. The check covers geometry and arithmetic. It cannot validate physical defects, cutting equipment, structural suitability or the authenticity of the input file. Use measured usable stock of the same material, thickness and finish. The planner conservatively requires either an exact fit or room for the full kerf.

## Reuse the tool from another site

The [shelf configurator](site/partner/) calls a single read-only operation through the [action bridge](site/bridge/bridge-actions.js). The bridge imports only the quote function and geometry module. It has no tab-state, profile or write operations. Its input consists of dimensions, quantities, prices, kerf and rotation. [Integration instructions](INTEGRATION.md) cover a second web origin, a browser client and direct use of the solver.

## Development

Use Node.js 22 or later. The solver and verifier have no package dependencies. Browser tests use Playwright and a local Chromium installation.

~~~sh
node --test tests/solver.test.mjs
npm ci
npx playwright install chromium
node tests/browser.mjs
~~~

[Testing and conformance](TESTING.md) · [Deployment](DEPLOY.md) · [Project description](submission/Devpost.md) · [Source attribution](NOTICE)

This project is licensed under [Apache 2.0](LICENSE). The included reference runtime retains its own [license](site/runtime/LICENSE.txt) and [upstream change notes](site/runtime/README.md).
