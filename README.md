# writeinchat

[![简体中文](docs/assets/lang-zh.svg)](README.zh-CN.md)

**Draw, write and solve by hand in ChatGPT.** Sketch a layout, write a formula or show the step where you got stuck. Send the page back to the same conversation without taking a screenshot.

[Try it](#try-it) · [User guide](docs/english.md) · [Setup](docs/english.md#deploy-your-own-copy) · [Data and privacy](docs/english.md#data-and-privacy) · [Developers](docs/development.en.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/story-en-dark.png">
  <img width="100%" src="docs/assets/story-en-light.png" alt="A RIDGE homepage sketched on dotted paper beside an example design with a sunset over mountain trails.">
</picture>

*The board is a screenshot with simulated pen input. The finished design illustrates one possible interpretation of the sketch.*

## Try it

In a supported ChatGPT conversation, type `@`, select **writeinchat** and try this prompt.

> Give me dotted paper. Wait for my sketch, then turn it into a mobile-friendly hiking homepage.

Draw with a stylus or mouse and tap **Send**. Follow up in the same chat, for example, “Move the title below the mountains.” Ask for another page whenever you need one.

[Website and interactive demo](https://writeinchat.app/) · If writeinchat is missing from your menu, [connect an existing app or deploy a private copy](docs/english.md#deploy-your-own-copy).

## Choose a workflow

| What you want to do | Ask writeinchat | What happens |
| --- | --- | --- |
| Sketch an idea | “Give me a blank page. Help me simplify the diagram after I send it.” | **Send** shares the current page as an image. |
| Compare alternatives | “Give me three pages of isometric paper.” | Flip between up to ten independent pages. Send them individually. |
| Write on iPad, read on desktop | “Open a two-screen writing pad.” | Open the same card on both devices. The tablet sends each finished drawing to the conversation. |
| Work through a problem | “Give me three linear equations. Hint at my first error when I submit.” | Write on each card. Confirm the synced set on the last one for a single review. |

## Writing tools

**Pen, eraser, undo and redo** stay on the floating toolbar. Tap the color swatch to choose from six ink colors, highlight without covering your writing, or adjust the width. Erase part of a line or swipe through whole strokes. **Clear page** affects only the current sheet and takes one tap to undo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/tools-en-dark.png">
  <img width="720" src="docs/assets/tools-en-light.png" alt="Writing options and a hand-drawn triangle with a highlighted equation.">
</picture>

## A paper for each page

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/papers-en-dark.png">
  <img width="720" src="docs/assets/papers-en-light.png" alt="A sketched cube on isometric paper with all twelve paper previews open.">
</picture>

Use the paper icon beside fullscreen to switch guides without changing ink. Move or fold the palette using its dotted handle. Use **Include paper when sending** to keep or hide guides. Staff lines, calligraphy grids and graph axes are included by default.

[All twelve papers](docs/english.md#paper-and-controls) · [Keep an editable copy](docs/english.md#freehand) · [Two devices](docs/english.md#two-devices)

## Practice and feedback

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/practice-en-dark.png">
  <img width="600" src="docs/assets/practice-en-light.png" alt="A single practice card with the handwritten steps for solving 2x + 3 = 9 and a Submit button.">
</picture>

Use **Submit** for a worked answer. Ask for a hint, a check of one step or a full walkthrough. Multi-question cards save drafts to the deployment database as you write. Ordinary freehand drafts stay on your device when storage is available. [How saving works](docs/english.md#data-and-privacy)

## Run locally

Use Node.js 22.21 or newer. Tests use in-memory SQLite and a simulated ChatGPT host.

```sh
git clone --branch main https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm ci
npm test
npm run preview:worksheet
```

Open `dist/worksheet-demo.html` to test practice cards offline. Open [docs/index.html](docs/index.html) locally to draw, change paper and download a PNG. The homepage demo resets on reload. Sending real messages requires a connected host.

[All documentation](docs/README.md) · [Developer guide](docs/development.en.md) · [Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/JacksonG258/writeinchat/issues/new/choose) · [Security](SECURITY.md) · [Apache 2.0](LICENSE)

Independent open-source project. No affiliation with OpenAI or Apple.
