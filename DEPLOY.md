# Publish the planner

The application is a static directory. It uses relative imports, has no build step and requires no account, API key or database for the main workflow.

## GitHub Pages

The intended public address is [the Offcut site folder](https://dewforest.github.io/offcut-network/site/). That URL includes the final slash. The repository entry page redirects to it.

1. Keep the root .nojekyll file and all of site/, including the runtime and bridge folders. Use the repository root as the source for the main branch. [GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. After publication, use the site folder directly for the competition link. Check the [manifest](https://dewforest.github.io/offcut-network/site/agent-manifest.json), [graph](https://dewforest.github.io/offcut-network/site/offcut.network.json) and [link map](https://dewforest.github.io/offcut-network/site/links.json) in a signed-out browser.
3. Verify the content types and public CORS response headers below. Exercise the planner and the [partner example](https://dewforest.github.io/offcut-network/site/partner/) with the deployed URL.
4. Run the published-site check in [TESTING.md](TESTING.md). The hosted site must stay freely accessible through judging. Keep an immutable copy of the submitted version.

~~~sh
curl -fsSI -H 'Origin: https://example.org' https://dewforest.github.io/offcut-network/site/agent-manifest.json
curl -fsSI -H 'Origin: https://example.org' https://dewforest.github.io/offcut-network/site/offcut.network.json
curl -fsSI https://dewforest.github.io/offcut-network/site/runtime/index.js
curl -fsSI https://dewforest.github.io/offcut-network/site/bridge/action-bridge.html
~~~

## Other hosts

Publish the contents of site/ as one HTTPS directory. Return HTTP 200 and the right MIME types for .json, .js, .mjs and .html. Keep the network and manifest public, including the response header below on all three public JSON documents.

~~~http
Access-Control-Allow-Origin: *
~~~

The bridge HTML must allow framing by intended consumers. Apply any frame restrictions to the main page separately. A single-page-app rewrite that serves HTML for missing modules breaks agent loading. Test a new deployment from a second origin using [INTEGRATION.md](INTEGRATION.md).

## Credential boundary

A project path shares its browser origin with other paths on the same host. The reference model settings store profiles in browser storage. Use a separate trusted origin for deployments that handle real provider credentials, especially on shared project hosting. No production credential belongs in the bundle, links or repository. The sample comparison and direct partner bridge use no model credentials.
