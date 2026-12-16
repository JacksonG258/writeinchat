![writeinchat](assets/cover.png)

# writeinchat

Write out a solution with Apple Pencil and get feedback in the ChatGPT conversation that gave you the problem. You can submit a partial solution and ask for a hint at the first mistake.

[中文首页](../README.md) · [Development](#development) · [Contributing](../CONTRIBUTING.md) · [Security](../SECURITY.md) · [Apache-2.0](../LICENSE)

## Try a problem

You need a connected **writeinchat** instance. If you do not see it in your plugin list, [deploy a copy](#development) in your own account. A public Site link does not install a personal account’s plugin. See [OpenAI’s sharing guidance](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites).

Open ChatGPT on iPad. Select it from the `@` menu and ask “Give me a linear equation and open the writing board. When I submit, give me a hint at the first mistake.”

| Mode | Use it when |
| --- | --- |
| 对话内嵌 · Inline | You want to write a few lines directly in the conversation. |
| 单平板 · iPad only | You want a full page with the native ChatGPT conversation available from the bottom bar on supported clients. |
| 平板＋显示器 · Two screens | You want the problem and feedback on your computer and a full writing surface on iPad. Open the same conversation on both devices and keep it in the foreground on desktop. |

Tap **交卷** to submit. The page clears after a successful save. The image sent for review contains the handwriting on white paper, without the grid or controls. If a review is delayed, use **请求点评** when available or ask for feedback in the same conversation.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/board-dark.png">
  <img width="100%" src="assets/board-light.png" alt="Solving a linear equation on the handwriting board">
</picture>

## Development

Use Node.js 22.21 or newer.

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm test
```

This builds the worker and runs the tests using an in-memory database and mocked callbacks. No third-party packages or API keys are needed. The full experience requires an MCP-capable ChatGPT host.

To deploy to your own ChatGPT Site, copy the [hosting template](../.openai/hosting.example.json) to `.openai/hosting.json` and fill in the project ID. Put the HTTPS origin without a trailing slash in `.openai/board-origin.txt`. Build with `npm run build`, apply the numbered [migrations](../drizzle) to the D1 binding `DB`, and deploy through your Site. The `/mcp` endpoint relies on verified user identity supplied by the host. Never trust a client-supplied identity header.

Drafts may be stored locally. Submitted images, questions, account references and synced feedback persist in the deployment database. Clearing the canvas does not delete those records. Operators should define retention and deletion procedures before inviting other people.

## Contribute

[Report an issue](https://github.com/JacksonG258/writeinchat/issues/new/choose) with your device, app version, writing mode and steps to reproduce. Use a sample question and remove personal information from screenshots. For sensitive reports, follow the [security policy](../SECURITY.md).

## License

Released under the [Apache License 2.0](../LICENSE). This independent project is not affiliated with OpenAI or Apple.
