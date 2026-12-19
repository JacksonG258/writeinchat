# writeinchat

[![简体中文](docs/assets/lang-zh.svg)](README.zh-CN.md)

[Try a problem](#try-a-problem) · [Setup guide](docs/english.md) · [Data and privacy](docs/english.md#data-and-privacy)

**Handwrite anything, right in ChatGPT.** Sketch a layout, write a formula or draw a diagram without switching apps or uploading screenshots.

**Interface language** The board follows your first message in the chat. Chinese selects Simplified Chinese. Other languages or an unknown language default to English. Later messages keep the same interface unless you ask, for example, “Switch writeinchat to Chinese.” Your questions, handwriting and feedback stay intact.

## Freehand

Select writeinchat with `@` in the conversation. Try “Give me a blank page. I’ll sketch a website layout for you to turn into HTML.” Draw right in the chat, then tap **Send** (发送). ChatGPT receives the drawing in the current conversation. In the Freehand beta, add up to ten pages, send each separately, or continue editing an earlier drawing. Choose **Save a local copy** (保存本机副本) after sending to keep editable strokes on this device.

**Two devices, one chat (beta).** Ask “Open a two-screen writing pad.” Keep the chat open on your computer and open that same card on your iPad. Tap **Send** to pass the drawing to your computer. The next page opens automatically after confirmation. [Testing and data handling (Chinese)](docs/freehand-v032.zh-CN.md)

Expand to fullscreen, drag or fold the palette, adjust pen and eraser sizes, and undo or redo strokes. Unsent drafts stay on the current device when storage is available. If sending fails, keep the page open and retry.

**Paper styles**　Try “Give me three sheets of dotted paper.” Use the paper icon next to fullscreen to preview 12 options including blank, grid, ruled, dotted, fine grid, graph, isometric, Cornell notes, music staff, English handwriting, Tian grid and Mi grid. Freehand starts blank and exercises start with a grid. Each notebook page or independent card remembers its choice locally when storage is available. Guides stay out of the submitted image.

## Handwriting practice

**Keep the explanation in view.**
Write on iPad while you read on your computer. Just open the same chat on both devices. Tap **Submit** to send your work, with no screenshots or manual uploads.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/two-screens-dark.png">
  <img width="100%" src="docs/assets/two-screens-light.png" alt="The computer shows the original equation and a hint while the student writes the next step on iPad.">
</picture>

*Illustrative desktop chat and a screenshot of the two-screen board with simulated handwriting.*

## Try a problem

writeinchat adds a handwriting board to a ChatGPT conversation. Use it to work through a new problem or follow along with an explanation you’re already reading. You can submit just the line you’re stuck on, ask a follow-up and keep writing in the same chat.

### Read on your computer, write on iPad

1. **On your computer**, select **writeinchat** from the `@` menu in ChatGPT. Keep the conversation open in the foreground. Try this prompt.

   > Open the writing board and give me a linear equation. I’ll write on my iPad. Keep the problem here, and when I submit, walk me through my steps in English. Give me a hint at the first mistake so I can try again.

2. **On iPad**, sign in with the same account and open that exact conversation. Open the board and choose **Tablet + monitor**. No pairing code is needed.
3. Write with Apple Pencil and tap **Submit**. ChatGPT reviews the page in the original chat. Read the explanation on your computer while you work through the next step on iPad.

Single boards send a page when you submit. For separate question cards, strokes and answer images are automatically saved to the server when you pause. Confirm the whole set on the last card. It doesn't stream each pen stroke to your computer. After the page is saved, the board clears so you can keep writing.

### Choose your setup

**Only have your iPad?** Write directly inside a message, or use the full screen and bring up the original chat when you need a hint. Choose one of these three layouts.

![From left to right, inline, iPad only and two screens.](docs/assets/modes.png)

| Mode | How to keep the explanation in view |
| --- | --- |
| **In chat** | Write inside the message and scroll back to the explanation on the same page. |
| **Tablet only** | Write full screen. On supported clients, pull up the native ChatGPT bar to read the conversation, then slide it down to write. |
| **Tablet + monitor** | Leave the problem and feedback on your computer while the whole iPad stays available for writing. |

**Need to connect writeinchat?** Follow the [ChatGPT Sites setup guide](docs/english.md#deploy-your-own-copy). The [source ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip) requires deployment. Clearing the board leaves submitted pages in the deployment database.

[Board controls](docs/english.md#using-the-board) · [Delayed feedback](docs/english.md#troubleshooting) · [Data and privacy](docs/english.md#data-and-privacy) · [Development](docs/english.md#development)

## Development

Use Node.js 22.21 or newer. The build bundles KaTeX and its fonts locally. Tests require no API keys.

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm ci
npm test
```

The command builds the components and runs tests with an in-memory database and simulated callbacks. The interactive board needs a ChatGPT host with MCP support.

[Developer guide](docs/english.md#development) · [Contributing](CONTRIBUTING.md) · [Report a bug](https://github.com/JacksonG258/writeinchat/issues/new/choose) · [Security](SECURITY.md)

Use sample work in public reports. Please keep real submissions and account details private.

## License

[Apache License 2.0](LICENSE) · [SVG logo](src/mark.svg) · [PNG logo](docs/assets/writeinchat.png)

writeinchat is an independent project with no affiliation to OpenAI or Apple.
