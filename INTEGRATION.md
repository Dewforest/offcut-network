# Use Offcut in another product

A shelf configurator, library of things or community woodshop can ask a practical question before committing stock. Given a bill of rectangular parts and the material on hand, how many sheets might be needed?

## Try two origins

Start these in separate terminals at the repository root.

~~~sh
python3 serve.py 48124
~~~

~~~sh
python3 serve.py 48125
~~~

Open [the configurator on port 48125](http://127.0.0.1:48125/partner/), expand **Inspect the request** and set **Offcut site folder** to the [publisher on port 48124](http://127.0.0.1:48124/). Check the payload before selecting **Request quote**. With the remnant enabled the estimate is $38. Clear it and request another quote for $76. Different ports are different browser origins.

The hosted partner example defaults to its own deployment folder. The two-origin test is also automated in [browser.mjs](tests/browser.mjs). [peer.mjs](tests/peer.mjs) tests a second agent site's full fetch-and-run flow through consent, caller-owned model routing, tool selection and the read-only bridge.

## Browser client

For a conventional web app, copy the [client](site/partner/client.js) and [reference runtime](site/runtime/) to your own static bundle, preserving their relative paths and licenses. Ask for consent in the UI before connecting. The client reads the manifest, checks the remote action catalog, calls the named operation with a fresh request ID, then disposes of the bridge.

~~~js
import { getQuote } from './partner/client.js';

const { result } = await getQuote('https://dewforest.github.io/offcut-network/site/', {
  stock: { w: 1220, h: 610, price: 38 },
  scraps: [{ w: 635, h: 600 }],
  parts: [{ w: 620, h: 290, q: 4 }],
  kerf: 3,
  rotate: false
});
console.log(result.fresh.priceUSD, result.reuse.priceUSD, result.savedUSD);
// 76 38 38
~~~

Choose trusted destinations. The publisher serves public static files. Its bridge runs in its own frame and sees the numeric request. It returns prices, material breakdown, placement coordinates and area totals. A network caller may additionally send tool data to its selected model. Cross-origin isolation protects web origins, so deploy unrelated sites on separate origins when private state is involved.

## Agent network callers

Use the exact [network URL](https://dewforest.github.io/offcut-network/site/offcut) as a tool reference in a caller network. The runtime resolves that symbolic URL through the [manifest](https://dewforest.github.io/offcut-network/site/agent-manifest.json). A direct HTTP visit to the symbolic URL is unnecessary. Allow the publisher origin in the caller's peer policy and request consent before contact. The agent definition is [offcut.network.json](site/offcut.network.json).

The peer can access only **quote_parts**. It cannot use **read_job**, **compare_options**, **verify_layout** or **adopt_plan**. Fields default to private across network boundaries. No incoming private data is needed.

## Contract

| Input | Bounds |
| --- | --- |
| stock | w and h in whole mm, 1–5000. Price in USD, 0–9999 to the cent |
| scraps | 0–8 finite pieces with w and h |
| parts | 1–16 rows with w, h and q. Each q is 1–32, up to 64 pieces total |
| kerf | 0–20 whole mm |
| rotate | Boolean. False keeps all part widths parallel to the stock width |

`null` for a fresh-only estimate means the solver found no such layout. The savings value is then unavailable too. The public operation rejects extra fields and returns a refusal when no layout is found. See the [registered schema](site/quote.js) and [direct solver](site/solver.js). For an offline integration, import the solver with local part names and use solve and verify directly.
