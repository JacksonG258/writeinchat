# writeinchat

**English** · [简体中文](#中文介绍) · [Setup guide](docs/english.md) · [部署指南](docs/development.md#部署到自己的-chatgpt-site) · [Apache-2.0](LICENSE)

**Handwrite directly in ChatGPT. Keep the explanation in view.**<br>
Write on iPad while you read on your computer. Just open the same chat on both devices. Tap **Submit** to send your work, with no screenshots or manual uploads.

**直接在 ChatGPT 对话里手写解题，边写边看解析。**<br>
电脑和 iPad 打开同一条对话，电脑看题和解析，平板手写。点一下**交卷**就能把解题过程发给 ChatGPT，省去截图和手动上传。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/two-screens-dark.png">
  <img width="100%" src="docs/assets/two-screens-light.png" alt="One ChatGPT conversation on two devices. The computer shows the original equation and a hint while the student writes the next step on iPad. 电脑保留原题和提示，平板接着写下一步。">
</picture>

*Illustrative desktop chat and a screenshot of the two-screen board with simulated handwriting.*<br>
*电脑对话为示意，平板为双屏模式截图，笔迹为模拟输入。*

## Try a problem

writeinchat adds a handwriting board to a ChatGPT conversation. Use it to work through a new problem or follow along with an explanation you’re already reading. You can submit just the line you’re stuck on, ask a follow-up and keep writing in the same chat.

### Read on your computer, write on iPad

1. **On your computer**, select **writeinchat** from the `@` menu in ChatGPT. Keep the conversation open in the foreground. Try this prompt.

   > Open the writing board and give me a linear equation. I’ll write on my iPad. Keep the problem here, and when I submit, walk me through my steps in English. Give me a hint at the first mistake so I can try again.

2. **On iPad**, sign in with the same account and open that exact conversation. Open the board and choose **平板＋显示器** (Two screens). No pairing code is needed.
3. Write with Apple Pencil and tap **Submit**. ChatGPT reviews the page in the original chat. Read the explanation on your computer while you work through the next step on iPad.

The board sends a page when you submit. It doesn't stream each pen stroke to your computer. After the page is saved, the board clears so you can keep writing.

### Choose your setup

**Only have your iPad?** Write directly inside a message, or use the full screen and bring up the original chat when you need a hint. The three mode names appear in Chinese, in this order.

![From left to right, inline, iPad only and two screens. 从左到右依次为对话内嵌、单平板、平板＋显示器。](docs/assets/modes.png)

| Mode | How to keep the explanation in view |
| --- | --- |
| **对话内嵌** · Inline | Write inside the message and scroll back to the explanation on the same page. |
| **单平板** · iPad only | Write full screen. On supported clients, pull up the native ChatGPT bar to read the conversation, then slide it down to write. |
| **平板＋显示器** · Two screens | Leave the problem and feedback on your computer while the whole iPad stays available for writing. |

**Need to connect writeinchat?** Follow the [ChatGPT Sites setup guide](docs/english.md#deploy-your-own-copy). The [source ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip) requires deployment. Clearing the board leaves submitted pages in the deployment database.

[Board controls](docs/english.md#using-the-board) · [Delayed feedback](docs/english.md#troubleshooting) · [Data and privacy](docs/english.md#data-and-privacy) · [Development](docs/english.md#development)

## 中文介绍

[English](#writeinchat) · [开始练习](#开始练习) · [自己部署](docs/development.md#部署到自己的-chatgpt-site) · [数据与隐私](docs/development.md#数据与隐私)

**ChatGPT 讲到哪一步，你就能在同一条对话里动笔算到哪一步。** 用 Apple Pencil 写下推导，卡住时只写几行也能交卷。点一下「交卷」，ChatGPT 就能结合原题看你的解题过程。省去截图、切换应用、手动上传和重打公式的步骤。

### 开始练习

**电脑看解析，平板接着写。** 两台设备登录同一个账号，打开同一条 ChatGPT 对话就能配合使用，无需配对码。

1. **在电脑上出题。** 在原对话输入 `@`，选中 **writeinchat**。把这条对话留在前台，试着发一句话。

   > 打开答题板，出一道一元一次方程。我在 iPad 上写。请保留原题，等我交卷后逐步检查。遇到错误先给提示，让我自己改。

2. **在 iPad 上手写。** 打开电脑上的那条对话，从答题板选择「平板＋显示器」。整块平板都可以用来写，电脑上的题目和聊天记录仍然可见。
3. **点「交卷」，看着提示继续算。** 比如你把第二行写成了 `2x = 9 + 3`，电脑上可以看到「等式两边同时减 3，右边还剩多少？」这时 iPad 已经腾出新的一页，你可以对照提示继续写。

交卷时才发送当页笔迹，电脑不会实时显示每一笔。答卷保存成功后画布自动清空，原题和点评留在原对话里。

### 按手边的设备选择写法

只带了 iPad 时，也可以在原对话里边写边看。想随时翻看前面的讲解，选「对话内嵌」。需要更多书写空间，选「单平板」。

| [启动页选项](docs/assets/modes.png) | 怎样看解析、接着写 |
| --- | --- |
| **对话内嵌** | 直接在消息卡片里手写，在同一页上下滚动就能回看讲解。 |
| **单平板** | 全屏写题。支持底部聊天面板的客户端可以拉起原对话看解析，拉下后继续写。具体手势由 ChatGPT 客户端决定。 |
| **平板＋显示器** | 电脑保留完整对话，iPad 全屏写题。想看下一步提示时直接看电脑，平板不用退出画布。 |

**还没连接 writeinchat？** [下载源码 ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip)，按[部署指南](docs/development.md#用-chatgpt-创建副本)在自己的 ChatGPT 账号中创建并连接副本。源码压缩包需要先部署，不能直接作为插件安装。

<details>
<summary>看一个例子，怎样对照提示改正下一步</summary>

交卷前，第二行把减号写成了加号。下面的圈注和点评是示例，展示了在电脑上可以读到的提示。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/demo-dark.png">
  <img width="100%" src="docs/assets/demo-light.png" alt="第一张答卷把第二行写成 2x = 9 + 3，提示引导学生检查等式两边的运算。">
</picture>

对照提示，在 iPad 新的一页上写出正确的推导，再次交卷。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/board-dark.png">
  <img width="100%" src="docs/assets/board-light.png" alt="改正第二行后，等式两边同时减 3 得到 2x = 6，再同时除以 2 得到 x = 3。">
</picture>

- 轻点六点手柄收起或展开工具栏，按住可以拖动。笔和橡皮的粗细可以分别调节。
- 在顶部题干上滑动阅读长题目。双屏模式下，点「显示题目」也能在 iPad 上看题。
- 想换模式时，先交卷，再在原对话里选中 writeinchat，发送「打开答题板」。切换入口或设备时，未交卷的笔迹可能不会保留。

</details>

<details>
<summary>已经交卷，电脑还没有看到点评？</summary>

让电脑上的原对话保持在前台，稍等片刻。在出题消息中点「查看原题」可找回题目和已同步的点评。如果出现「请求点评」，点一次即可，也可以在原对话里发送「请点评我刚交的手写答卷」。跨设备消息的显示速度取决于 ChatGPT 客户端。

</details>

清空画布后，已提交的答卷仍保存在部署实例的数据库中。向他人开放前，请阅读[数据与隐私说明](docs/development.md#数据与隐私)。

## Development · 本地开发

Use Node.js 22.21 or newer. No third-party dependencies or API keys are needed for the tests.<br>
使用 Node.js 22.21 或更新版本。运行测试无需安装第三方依赖或配置 API 密钥。

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm test
```

The command builds the components and runs tests with an in-memory database and simulated callbacks. The interactive board needs a ChatGPT host with MCP support.<br>
这条命令会先构建组件，再用内存数据库和模拟回调测试交卷、原题保留、点评同步和账号隔离。完整书写体验需要支持 MCP 的 ChatGPT 宿主。

[Developer guide](docs/english.md#development) · [开发与部署](docs/development.md) · [Contributing / 参与贡献](CONTRIBUTING.md) · [Report a bug / 反馈问题](https://github.com/JacksonG258/writeinchat/issues/new/choose) · [Security / 安全报告](SECURITY.md)

Use sample work in public reports. Please keep real submissions and account details private.<br>
公开反馈请使用虚构的题目和笔迹，勿上传个人答卷或账号信息。

## License · 许可证

[Apache License 2.0](LICENSE) · [SVG logo](src/mark.svg) · [PNG logo](docs/assets/writeinchat.png)

writeinchat is an independent project with no affiliation to OpenAI or Apple.<br>
writeinchat 是独立开源项目，与 OpenAI 及 Apple 无隶属关系。
