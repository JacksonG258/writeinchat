# writeinchat

**English** · [简体中文](#中文介绍) · [Setup guide](docs/english.md) · [部署指南](docs/development.md#部署到自己的-chatgpt-site) · [Apache-2.0](LICENSE)

**Write your solution on iPad. Get a hint in the same ChatGPT conversation.**<br>
**在 iPad 上手写解题，回到原来的 ChatGPT 对话看逐步点评。**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/demo-dark.png">
  <img width="100%" src="docs/assets/demo-light.png" alt="For 2x + 3 = 9, the student writes 2x = 9 + 3. The hint asks what to do on the right if you subtract 3 on the left. 第二行把减号写成了加号，提示引导学生检查等式两边的运算。">
</picture>

*Board screenshot with simulated handwriting. The circle and hint illustrate the mistake.*<br>
*答题板截图使用模拟笔迹，圈注和提示仅作示例。*

writeinchat is a ChatGPT plugin for working through problems with Apple Pencil. Submit a few lines when you get stuck, or send a whole page for review. ChatGPT can see the steps you wrote and refer back to the original problem. You can keep asking questions without taking a screenshot or typing out equations.

## Try a problem

**First visit?** You need a connected copy of writeinchat. If it’s missing from your plugin list, follow the [ChatGPT Sites setup guide](docs/english.md#deploy-your-own-copy). The [GitHub ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip) contains source code and requires deployment.

1. In ChatGPT, type `@`, select **writeinchat** and try this prompt.

   > Give me a linear equation and open the writing board. When I submit, check my steps in English. If I make a mistake, point out the first one and give me a hint. Let me finish the solution.

2. Open the same conversation on iPad. Pick a mode and write as far as you can.
3. Tap **交卷** (Submit). The board saves a white-background image of your handwriting without the grid or controls. The page clears after saving. Look for feedback in the original conversation.

### Choose your setup

The board controls are in Chinese. The options below follow the order on screen.

![From left to right, inline, iPad only and two screens. 从左到右依次为对话内嵌、单平板、平板＋显示器。](docs/assets/modes.png)

| Mode | Where you write | Where you read |
| --- | --- | --- |
| **对话内嵌** · Inline | Inside the message | Scroll through the same chat. |
| **单平板** · iPad only | Full screen on iPad | Use the native ChatGPT bar where supported. Its behavior depends on the client. |
| **平板＋显示器** · Two screens | Full screen on iPad | Keep the same chat open in the foreground on your computer. Use the same account on both devices. No pairing code is needed. |

[Board controls and screenshots](docs/english.md#using-the-board) · [Delayed feedback](docs/english.md#troubleshooting) · [Development](docs/english.md#development)

Clearing the board leaves saved submissions in the deployment database. See [data and privacy](docs/english.md#data-and-privacy) before inviting others.

## 中文介绍

[English](#writeinchat) · [开始练习](#开始练习) · [自己部署](docs/development.md#部署到自己的-chatgpt-site) · [数据与隐私](docs/development.md#数据与隐私)

writeinchat 是一个在 ChatGPT 对话里用 Apple Pencil 写题的插件。你可以写完整页再交，也可以只写到卡住的那一步。ChatGPT 能结合原题和这一页推导给出提示，之后可以在同一条对话里继续追问，不用截图或重打公式。

比如上图里，第二行写成了 `2x = 9 + 3`。你可以让 ChatGPT 先问一句「左边减了 3，右边应该做什么运算？」自己改完这一步，再交下一页。

### 开始练习

**第一次用？** 如果插件列表里还没有 writeinchat，可以[下载源码 ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip)，按[部署指南](docs/development.md#用-chatgpt-创建副本)在自己的 ChatGPT 账号中创建并连接副本。源码压缩包需要先部署，不能直接作为插件安装。

1. 在 ChatGPT 里输入 `@`，选中 **writeinchat**，试着发一句话。

   > 请出一道一元一次方程，打开答题板。等我交卷后，按步骤检查。如果有错，先指出第一处错误，给个提示，让我自己算完。

2. 在 iPad 上打开同一条对话，选一种答题方式，直接在方格纸上写。也可以自己写下题目和推导，随时交卷。
3. 点 **交卷**。答题板会把这一页笔迹保存成白底图片，不含网格和工具栏。保存成功后画布自动清空，回到原对话即可查看点评或继续追问。

| [启动页选项](docs/assets/modes.png) | 适合什么时候 | 题目和点评在哪看 |
| --- | --- | --- |
| **对话内嵌** | 随手算几行 | 直接在消息卡片里写，上下滚动就能看前后文。 |
| **单平板** | 只带了 iPad，需要整页书写 | 全屏写题，在支持的客户端用底部原生聊天栏查看对话。具体手势取决于 ChatGPT 客户端。 |
| **平板＋显示器** | 电脑看题，iPad 专心写 | 两端用同一账号打开同一条对话，电脑保持前台看题和点评，iPad 全屏书写，无需配对码。 |

<details>
<summary>查看完整解法和书写工具</summary>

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
