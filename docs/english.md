# writeinchat setup and user guide

[Overview](../README.md) · [中文首页](../README.zh-CN.md) · [Deploy your own copy](#deploy-your-own-copy) · [Board controls](#using-the-board) · [Development](#development)

Write with Apple Pencil directly in a ChatGPT conversation. Keep the explanation on your computer while you work on iPad, or write right inside the chat on iPad alone. Tap **Submit** to send the current page without taking a screenshot or uploading a file by hand.

## Try a problem

If you already see **writeinchat** in ChatGPT’s `@` menu, select it and ask for a problem. You can also write a problem of your own on a blank page. Try a short prompt first.

> Open the writing board for 2x + 3 = 9. When I submit, give me a hint in English about the first incorrect step. Don’t reveal the answer yet.

### Computer and iPad

1. On your computer, leave the conversation with the problem open in the foreground.
2. On iPad, use the **same account** and open **that conversation** from your history. Choose **平板＋显示器** (Two screens) on the board. If you only see the question, select writeinchat and ask it to open the board in this chat. There is no pairing code.
3. Write until you want feedback, then tap **Submit**. The app sends the page for review only when you submit it. Once the page is saved, the iPad clears the writing area.
4. Read the feedback in the original chat on your computer. Keep it in view while you try the next step on iPad.

### iPad alone

Choose **对话内嵌** (Inline) to write inside the message and scroll through the surrounding explanation. For more space, choose **单平板** (iPad only). Where the ChatGPT client supports it, pull up the native conversation panel to read a step, then slide it down to keep writing.

[Compare all three modes](../README.md#choose-your-setup)

## Deploy your own copy

You need access to ChatGPT Sites and permission to create a plugin. A public Site link alone does not install a personal account’s plugin for a friend. Check [OpenAI’s hosting and sharing instructions](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites) for account and workspace requirements.

### Set up with ChatGPT Sites

1. Download the [source ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip). It contains the project files and needs a host to run.
2. On a computer, attach the ZIP to a new ChatGPT conversation, select Sites and send the request below.
3. Review the proposed configuration and permissions. Once the Site is published privately, connect its plugin and [try a problem](#try-a-problem) on iPad using the same account.

> Create a new private ChatGPT Site for writeinchat using the attached source. Follow the manual setup in docs/english.md. Use a Worker with MCP and a D1 database bound as DB. Configure the new Site ID and origin, apply the migrations in drizzle and run npm test. If the tests pass, publish privately and show me how to connect the plugin. Leave my existing Sites unchanged.

### Manual setup

1. Create a Site with MCP enabled and a D1 binding named `DB`. Record the project ID and the HTTPS origin.
2. Copy [hosting.example.json](../.openai/hosting.example.json) to `.openai/hosting.json`. Replace `YOUR_SITE_PROJECT_ID` with your project ID.
3. Put the HTTPS origin on a single line in `.openai/board-origin.txt`, for example `https://your-site.example.com`. Omit the trailing slash and any path. Keep both configuration files in your private build environment.
4. Run `npm ci` and `npm test` and check `dist/.openai/hosting.json`. Apply the numbered [database migrations](../drizzle) to `DB` in order, skipping any that have already run. Deploy the Worker through your Site.
5. Check that `GET /health` returns `{"ok":true}`. Connect the Site’s `/mcp` service in ChatGPT. Submit a sample page and confirm that feedback arrives in the conversation where you started.

The server relies on the host to authenticate each user and set `oai-authenticated-user-id`. If you change hosts, use a trusted authentication layer and prevent clients from supplying that header directly.

## Using the board

Suppose you submit `2x = 9 + 3` as your second line. The example below marks the sign error and shows a hint you could read in the chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/demo-en-dark.png">
  <img width="100%" src="assets/demo-en-light.png" alt="Illustrative hint next to simulated handwriting. If you subtract 3 on the left, what should you do on the right?">
</picture>

With the hint still visible on your computer, you can correct the calculation on iPad. Subtracting 3 from both sides gives `2x = 6`, then dividing both sides by 2 gives `x = 3`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/board-en-dark.png">
  <img width="100%" src="assets/board-en-light.png" alt="The handwritten solution shows 2x + 3 = 9, then 2x = 9 − 3, then 2x = 6 and finally x = 3. The movable toolbar sits below the work.">
</picture>

| On screen | What it does |
| --- | --- |
| Six-dot handle | Tap to collapse or expand the toolbar. Drag to move it away from your work. |
| 笔 / 橡皮 | Select the pen or eraser. Adjust **粗细** to set the width for each tool separately. |
| 显示题目 | Show the problem on iPad in two-screen mode. Scroll inside the question area to read longer prompts. |
| Submit | Save the current page and request feedback. The board clears once the save succeeds. |
| 查看原题 | Expand the original problem in the question message and read any synced feedback. |
| 请求点评 | Retry a review request for a saved page when this button appears. |

## Troubleshooting

**The computer still shows the question.** Keep the same conversation in the foreground on both devices. The question message on the computer normally requests the review. If it doesn’t take over, the iPad can try after about eight seconds. That delay is separate from ChatGPT’s response time. Check **查看原题** for synced feedback. If needed, tap **请求点评** once or ask “Please review the handwritten page I just submitted.”

**The chat bar opens differently on my iPad.** ChatGPT controls the native chat panel and keyboard. Choose **对话内嵌** (Inline) if you want the surrounding messages visible as you write.

**I want to switch modes.** Submit your page first. In the original conversation, select writeinchat and ask it to open the writing board again. Unsaved handwriting may stay on the original device or board.

## Data and privacy

Freehand uses a separate device-local draft for each canvas. Unsent work may be lost when the host closes a frame if local storage is unavailable. Send delivers an image to the active ChatGPT conversation through `ui/message`. Compatible older clients can attach an uploaded ChatGPT file through widget state and send a short follow-up. Freehand does not store drawings in the writeinchat database. Check the conversation before retrying a timed-out send.

Multi-question cards share one worksheet. The app automatically saves strokes and images to the deployment database when you pause. Unsubmitted drafts remain until submission or cleanup. Check the synced count on the last card before confirming. Submitting removes server drafts and keeps the submitted pages.

The single board tries to keep drafts in local storage. Submitting exports a white-background PNG or JPEG of the page, without the grid and controls. ChatGPT reads that image during review. The deployment database stores practice sessions, questions, submitted images, account references and synced feedback. Event subscriptions also store callback URLs, signing keys and expiry times.

Clearing the canvas leaves submitted records in the database. This repository has no scheduled cleanup for submitted pages. Before inviting others, restrict database access, set a retention period and provide a way to request deletion. Use fictional examples when reporting bugs.

## Development

Use Node.js 22.21 or newer. No additional packages or API keys are needed to build and test locally.

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm ci
npm test
```

`npm test` builds the project and runs tests using an in-memory database and simulated callbacks. For a build alone, use `npm run build`. The interactive experience requires a ChatGPT host with MCP support.

| Part | Source |
| --- | --- |
| Practice sessions, tools and account isolation | [server.js](../src/server.js) |
| Board modes and submission | [board.js](../src/board.js) and [solo/board.js](../src/solo/board.js) |
| Pen strokes, export and toolbar | [ink.js](../src/ink.js) and [palette.js](../src/palette.js) |
| ChatGPT communication and feedback requests | [bridge.js](../src/bridge.js) and [review.js](../src/review.js) |
| Original question and synced review | [receipt.js](../src/receipt.js) |

## Contribute

[Report an issue](https://github.com/JacksonG258/writeinchat/issues/new/choose) with your device, app version, mode and steps to reproduce. See the [contribution guide](../CONTRIBUTING.md) for code changes. Follow the [security policy](../SECURITY.md) for sensitive reports.

## License

Released under the [Apache License 2.0](../LICENSE). This independent project is not affiliated with OpenAI or Apple.
