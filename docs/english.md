![writeinchat](assets/cover.png)

# writeinchat

Write out a solution with Apple Pencil and get feedback in the ChatGPT conversation that gave you the problem. You can submit a partial solution and ask for a hint at the first mistake.

[中文首页](../README.md) · [开发指南](development.md)

## Try a problem

Connect a deployed instance of **writeinchat** in ChatGPT. Select it from the `@` menu and ask “Give me a linear equation and open the writing board. When I submit, give me a hint at the first mistake.”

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

Run `npm test` with Node.js 22.21 or newer. This builds the worker and runs the tests using an in-memory database and mocked callbacks. No third-party packages or API keys are needed. The full experience requires an MCP-capable ChatGPT host.

To deploy to your own ChatGPT Site, copy the [hosting template](../.openai/hosting.example.json) to `.openai/hosting.json` and fill in the project ID. Put the HTTPS origin without a trailing slash in `.openai/board-origin.txt`. Build with `npm run build`, apply the numbered [migrations](../drizzle) to the D1 binding `DB`, and deploy through your Site. The `/mcp` endpoint relies on verified user identity supplied by the host. Never trust a client-supplied identity header.

Drafts may be stored locally. Submitted images, questions, account references and synced feedback persist in the deployment database. Clearing the canvas does not delete those records. Operators should define retention and deletion procedures before inviting other people.

This project is being prepared for release. No open-source license has been selected yet.
