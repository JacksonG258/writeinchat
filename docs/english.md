# Using writeinchat

[Overview](../README.md) · [简体中文](guide.zh-CN.md) · [Connect](#deploy-your-own-copy) · [Troubleshooting](#troubleshooting) · [Developers](development.en.md)

Start by deciding what you want ChatGPT to receive. **Send** adds the current drawing to the conversation. **Submit** requests feedback on a solution. **Submit all** turns in a set of answers together. Features vary by connected version.

## Freehand

1. In the conversation where you want the reply, select writeinchat with `@`. Ask “Open a blank page. When I send a diagram, explain it in one paragraph.”
2. Use a pen or mouse. Draw a small diagram and tap **Send**. There is no separate grading step. Follow up in the same conversation.
3. **Continue editing** starts a new draft from the sent page. Sending again creates another message. The earlier image stays as it was.
4. To edit after reopening, choose **Save a local copy** after sending. Return to the original card on the same client and device. Removing that copy leaves the chat message intact.

Use the trash button to delete the current page. Blank pages disappear immediately. Pages with strokes or local copies ask for confirmation. Deleting a page removes its local copy and renumbers the others. At least one page remains. Images already sent to the chat stay there.

Want to compare three designs? Ask for three pages in one notebook. The page controls add and switch pages, up to ten. Each page has its own strokes, undo history and paper choice. Send each one, then ask ChatGPT to compare them. For a new canvas lower down in a long chat, ask for a fresh page.

## Paper and controls

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/papers-en-dark.png">
  <img width="720" src="assets/papers-en-light.png" alt="The paper button opens a menu of twelve previews next to a hand-drawn cube.">
</picture>

Ask for the paper by name or open the paper icon next to fullscreen. Select a thumbnail, or use the arrow keys and Enter. Escape dismisses the menu. A manual choice takes priority on that device when storage works.

| Paper | Try it for |
| --- | --- |
| Blank · Dotted | Rough layouts, flowcharts and quick notes |
| Grid · Fine grid · Graph | Algebra, scaled diagrams and graphs with axes |
| Isometric | A cube, furniture or a room in three dimensions |
| Ruled · Cornell | Linear notes or a cue column and a summary area |
| Music staff · Handwriting | Five-line music notation or four-line English letter practice |
| Tian grid · Mi grid | Chinese characters with center guides or added diagonals |

Freehand opens on blank paper and practice opens on grid paper unless requested otherwise. Use **Include paper when sending** in the paper menu. Music staff, Tian grid, Mi grid, isometric, graph and handwriting paper include guides by default. Other styles start with guides off. Blank paper has no guides. Your device remembers each page’s choice for each style.

- Drag the six-dot handle to move the toolbar. Tap it to collapse or expand.
- Tap the swatch or tap the active pen or eraser again to open **Writing options**. Choose a pen or highlighter, then select a color. The two tools remember separate widths while this page is open.
- **Pixel eraser** removes just the touched area. **Stroke eraser** removes the entire line you cross, even if you sweep over several lines at once.
- **Clear page** removes the ink on this page and leaves the paper in place. Undo restores it in one step during the same editing session. To remove a page from the notebook, use the trash button instead.
- On a tablet, write with the stylus and scroll with a finger. Fullscreen availability depends on the host.
- The first user message sets the default interface language. Chinese selects Simplified Chinese, other or unknown languages select English. To switch deliberately, ask “Switch the writeinchat interface to Chinese.” The question and handwriting stay unchanged. Hosts without a stable session identifier may need a reminder.

## Two devices

On your computer ask “Open a two-screen writing pad.” Keep the receiving card visible in the foreground. On your iPad use the **same account, workspace, conversation and card**. A second request opens a different link.

Tap **Send** on the tablet. Only a finished image is relayed. After confirmation the tablet offers a fresh page. Before writing again, **Previous drawing** can restore the last drawing. If the receiver is unavailable the tablet may send directly. Check the chat before retrying.

Receiving pauses after roughly 15 idle minutes. Resume on the computer. A link expires after 24 hours. Open a fresh link then. Desktop refresh and fullscreen behavior vary by client.

### Change the guide on the same pad

On supported builds, try “Add a phone outline to this paired pad so I can sketch the bottom navigation.” Wait for it to appear on the tablet. If you have unsent ink, a new guide waits. Send the current page and check the next guide before drawing again.

After reopening the chat, check that the receiver is visible. If fullscreen is unavailable, keep writing inline. After a reload, check the original card on the same device and client for a draft. Storage limits or cleared site data can prevent recovery.

## Try a problem

On newer builds with image messaging, the submitted pages appear as images in the original chat. Review instructions travel separately. Older clients may show an attachment label.

> Give me three linear equations, each on its own card. After I submit, point out the first incorrect step and wait for my correction.

Write on each card. Wait for automatic saves. On the **last card**, select **Submit all** and check the synced count. If a page is blank or missing, go back and finish it before confirming. A newer revision can require another confirmation. Submitted cards show a read-only preview.

For one question, tap **Submit** on its card. For a guided exercise across devices, explicitly ask for two-screen practice. Keep the prompt on the computer and open the same chat on iPad. In the mode selector choose the tablet and monitor option. For one device, use inline mode or request a fullscreen board. Math in the question can include LaTeX rendered by KaTeX.

## Deploy your own copy

If you already have access to a connected instance, select it in the chat. A repository ZIP contains source code. A private Site belongs to its owner. Neither alone connects a new account.

For a separate instance you need a workspace that supports Sites, MCP and D1. Download the [main branch ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip), attach it to a new conversation with Sites and ask:

> Create a new private writeinchat Site from this source. Follow docs/development.en.md. Enable MCP, bind D1 as DB, set the new origin and project ID, run npm test and apply pending migrations. Publish privately and show me the connection entry. Leave other Sites unchanged.

Connect the resulting app using the same account. Test one drawing and one practice card. See [manual setup](development.en.md#deploy-a-private-instance) for the configuration and smoke tests.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| No card or missing paper styles | Check the selected instance and version. Reopen the app in a new chat after a tool refresh. An old message can still reference an older widget. |
| Only the last question appears | Some hosts replace consecutive widgets. Ask to reopen the missing question from the same exercise before submitting. |
| Delivery uncertain | Look for the image in the original chat before tapping Send again. Keep the draft open. |
| No feedback yet | Keep the original conversation visible and ask to review the last submission. Avoid resubmitting the same work. |
| A page still counts as marked after erasing | Use Stroke eraser or Clear page in Writing options. |

## Data and privacy

| Action | Where the content goes |
| --- | --- |
| Ordinary freehand | Drafts and optional editable copies use local storage when available. Send passes an image to ChatGPT. Ordinary freehand images are not saved as practice submissions in D1. |
| Two-screen freehand | When the receiver is ready, D1 temporarily holds an encrypted image for one claim within 16 seconds. Claiming or canceling clears the packet. Cleanup of expired packets may run later. Connection and receipt records have a separate lifetime. On builds with guides, the latest guide is stored encrypted for the life of the link. |
| Practice | Single-board drafts try local storage. Independent multi-question cards automatically save strokes and images in the deployment database **before submission**. Submitting removes those server drafts and keeps the submitted answers. |

The deployment can retain questions, account references, images, synced reviews and callback configuration. Chat language uses a scoped identifier and revision. Clearing a page does not remove sent messages or database records. Local data may disappear after storage cleanup or device changes. Ask the operator about retention and deletion before sending sensitive content. Use fictional work in [bug reports](../CONTRIBUTING.md).

## Development

See the [developer guide](development.en.md), [security policy](../SECURITY.md) and [license](../LICENSE).
