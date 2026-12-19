# Developing writeinchat

[Overview](../README.md) · [User guide](english.md) · [中文开发指南](development.md) · [Documentation index](README.md)

The project packages a Worker with MCP tools and embedded HTML widgets. ChatGPT hosts the widgets and handles conversational responses. The Worker serves tool calls and resources, scopes records to the authenticated user and uses D1 for persistent state. The product tour in [index.html](index.html) is a separate static document.

## Local checks

Use Node.js 22.21 or newer. From a checkout of `main` run the following commands.

```sh
npm ci
npm test
npm run preview:worksheet
```

The test runner builds [the Worker](../build.mjs), applies migrations to in-memory SQLite and simulates callbacks. No production keys are needed. With no Site configuration the build uses a reserved `.invalid` origin and omits hosting metadata. Open `dist/worksheet-demo.html` to test three independent frames and submission in memory. Reload resets the demo. It does not send a chat message.

For browser coverage and reproducible documentation screenshots, install Playwright locally without changing the project lockfile.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
npm run test:browser
node scripts/capture-docs.mjs
git diff --check
```

The [capture script](../scripts/capture-docs.mjs) runs Chromium with a simulated host and deterministic pen paths in both languages and color schemes. Review the generated files before committing. Browser tests exercise the bridge and widgets. Validate Pencil input, native fullscreen, host message delivery and background behavior on actual devices as well. [Freehand tests](../test/freehand.mjs) cover fully erased pages in WebKit. [Writing tool tests](../test/writing-tools.mjs) check color, opacity, stroke removal and undo after clearing.

## Tool and widget map

| Flow | Entry and behavior | Implementation |
| --- | --- | --- |
| Freehand | `insert_canvas` creates a fresh canvas. `insert_canvases` accepts a count of 2–10. One send produces one page. | [Freehand](../src/freehand.js) · [Sheet](../src/sheet.js) · [Transport](../src/transport.js) |
| Two-screen writing | `open_writing_pad` creates a paired result. A ready desktop can claim an offered image once. | [Client](../src/freehand-link.js) · [Relay](../src/relay-server.js) |
| One to ten questions | `create_worksheet` accepts the entire set and renders the first page. Call `open_question_card` for each remaining page in order with the same exercise ID. | [Tools](../src/server.js) · [Worksheet](../src/worksheet.js) |
| Three cards | `prepare_three_cards` creates the group. Call `render_question_1`, `render_question_2`, `render_question_3` in order. The last card confirms the synced revisions. | [Cards](../src/card.js) · [Integration test](../test/three-frames.mjs) |
| Resume | `reopen_worksheet` uses the original exercise. Reopen other pages individually. Visible widgets depend on the client. | [Lifecycle test](../test/card-lifecycle.mjs) |
| Guided practice | `begin_practice` and `publish_question` preserve the exercise context across devices. | [Board](../src/board.js) · [Solo](../src/solo/board.js) · [Review](../src/review.js) · [Receipt](../src/receipt.js) |

### Paper, math and language

- [Paper IDs](../src/paper-styles.json) drive the MCP enum and [picker](../src/paper-style.js). Use e.g. `{"count":3,"paper_style":"isometric","first_message_language":"en"}` with `insert_canvases`. The [CSS](../src/design.css) guides sit behind the [ink bitmap](../src/ink.js). Device-local selections take precedence on reopening. Test the rendered backgrounds and compare export bytes.
- A question can include line breaks, lists, bold, inline code and math, e.g. `$x^2$` or `$$\\frac{1}{2}$$` in a JSON string. KaTeX and fonts ship with the widget. Unsupported expressions retain their source.
- The caller supplies `first_message_language` based on the first user message. The default is English. Explicit changes use `set_writing_language`. A stable host session enables a scoped language revision. The plugin does not need to fetch conversation history. See [language tests](../test/i18n.test.js).

## Deploy a private instance

1. Create a private Site with MCP and a D1 binding named `DB`. For an existing Site, verify its identity, audience, connection and current version first.
2. In its private source checkout copy [hosting.example.json](../.openai/hosting.example.json) to `.openai/hosting.json`. Set the actual project ID. Write the bare HTTPS origin to `.openai/board-origin.txt` with no path, trailing slash or `/mcp`. Keep both files out of the public repository.
3. Run `npm ci` and `npm test`. Check `dist/server/index.js`, `dist/.openai/hosting.json` and the migration bundle. Apply only pending [migrations](../drizzle) in journal order through the deployment workflow. The current series ends at `0011_paper_template`. It reads earlier `paper_style` data as a fallback. Never edit applied migrations.
4. Publish the packaged Worker and connect its MCP app. An authenticated `GET /health` returns `{"ok":true}`. The root path serves the same interactive prototype as `docs/index.html`. It previews and downloads ink locally without a host or database. Reloading clears the prototype. Verify tool discovery, a named paper, a sent image and a worksheet submission in a test conversation. Check that the deployment and tool list belong to the intended instance.

For maintenance of the owner's beta Site, [AGENTS.md](../AGENTS.md) describes the release workflow. In a clean beta checkout run `npm run site:stage -- <checkout_path> <project_id> <current_live_url>` with the real values from Sites. This copies committed inputs to a separate verified source checkout. It stops on divergence. It does not publish. Build and publish through the Sites workflow with temporary credentials. GitHub Actions runs tests independently. A push does not deploy this Site.

### Data boundaries

See [data and privacy](english.md#data-and-privacy) for storage by mode. The host must authenticate users and supply a trusted `oai-authenticated-user-id`. If hosting elsewhere, prevent callers from setting this identity directly. Restrict D1 access, keep callback secrets private and define retention and deletion policies. This branch has no periodic purge of submitted practice pages. Relay expiration is separate.

### Before merging

Check both languages, light and dark themes, narrow widths, long chats, per-page undo, device-local recovery and offline retry. Test the last-card confirmation after editing a different page. Preserve old resource URIs for historic conversations. Use synthetic data only. [Contribution guide](../CONTRIBUTING.md) · [Security](../SECURITY.md)
