# writeinchat

[![English](docs/assets/lang-en.svg)](README.md)

[开始练习](#开始练习) · [自己部署](docs/development.md#部署到自己的-chatgpt-site) · [数据与隐私](docs/development.md#数据与隐私)

**在 ChatGPT 对话里直接写公式、画草图、手写回复。** 省去截图和手动上传，ChatGPT 可以结合上文看懂你画的内容。

**界面语言**　按本对话的首条用户消息确定。中文使用简体中文，其他语言或无法判断时默认英文。中途换语言提问不会改变界面。需要时直接说「把 writeinchat 界面切换成英文」。题目、笔迹和点评原文保持不变。

## 自由书写

在对话中输入 `@` 选中 writeinchat，试试说「给我一张白纸，我画个网页布局，你按草图写代码」。直接在白纸上画，点 **发送**。在 Freehand 测试版里，点加页按钮最多可用十页，每次只发送当前页。发完还能继续编辑。想下次回来接着画，发送成功后点「保存本机副本」。

**双屏自由书写（测试版）**　对 ChatGPT 说「开启双屏自由书写」。电脑留在原对话，iPad 打开同一条消息，写完点「发送」。电脑接收图片，iPad 确认发出后自动换纸。[测试步骤和数据说明](docs/freehand-v032.zh-CN.md)

支持全屏、可移动工具栏、笔和橡皮粗细调节、撤销和重做。未发送的草稿只尝试保存在当前设备。发送失败时先保留画布，等网络恢复再试。

**纸张样式**　试试说「给我三页点阵纸」。点全屏旁的纸张图标，在预览菜单中选择 12 种纸张之一。支持空白纸、方格纸、横线纸、点阵纸、细方格、坐标纸、等距网格、康奈尔笔记、五线谱、英文四线格、田字格和米字格。自由书写默认空白，练习默认方格。浏览器允许本地存储时，每页和每张独立题卡分别记住选择。发送或交卷时，背景辅助线不会出现在图片里。

## 手写练习

**边写边看解析。**
电脑和 iPad 打开同一条对话，电脑看题和解析，平板手写。点一下**交卷**就能把解题过程发给 ChatGPT，省去截图和手动上传。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/two-screens-dark.png">
  <img width="100%" src="docs/assets/two-screens-light.png" alt="电脑显示原题和提示，学生在 iPad 上手写下一步。">
</picture>

*电脑对话为示意，平板为双屏模式截图，笔迹为模拟输入。*

**ChatGPT 讲到哪一步，你就能在同一条对话里动笔算到哪一步。** 用 Apple Pencil 写下推导，卡住时只写几行也能交卷。点一下「交卷」，ChatGPT 就能结合原题看你的解题过程。省去截图、切换应用、手动上传和重打公式的步骤。

## 开始练习

**电脑看解析，平板接着写。** 两台设备登录同一个账号，打开同一条 ChatGPT 对话就能配合使用，无需配对码。

1. **在电脑上出题。** 在原对话输入 `@`，选中 **writeinchat**。把这条对话留在前台，试着发一句话。

   > 打开答题板，出一道一元一次方程。我在 iPad 上写。请保留原题，等我交卷后逐步检查。遇到错误先给提示，让我自己改。

2. **在 iPad 上手写。** 打开电脑上的那条对话，从答题板选择「平板＋显示器」。整块平板都可以用来写，电脑上的题目和聊天记录仍然可见。
3. **点「交卷」，看着提示继续算。** 比如你把第二行写成了 `2x = 9 + 3`，电脑上可以看到「等式两边同时减 3，右边还剩多少？」这时 iPad 已经腾出新的一页，你可以对照提示继续写。

多题独立卡片在停笔后自动将笔迹和答题图片保存到服务器，在最后一张卡片统一交卷。单题画布交卷时才发送当页笔迹，电脑不会实时显示每一笔。答卷保存成功后画布自动清空，原题和点评留在原对话里。

## 按手边的设备选择写法

只带了 iPad 时，也可以在原对话里边写边看。想随时翻看前面的讲解，选「对话内嵌」。需要更多书写空间，选「单平板」。

![从左到右依次为对话内嵌、单平板、平板＋显示器。](docs/assets/modes.png)

| 答题模式 | 怎样看解析、接着写 |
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

## 本地开发

使用 Node.js 22.21 或更新版本。构建时会将 KaTeX 和字体打包到组件中，运行测试无需配置 API 密钥。

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm ci
npm test
```

这条命令会先构建组件，再用内存数据库和模拟回调测试交卷、原题保留、点评同步和账号隔离。完整书写体验需要支持 MCP 的 ChatGPT 宿主。

[开发与部署](docs/development.md) · [参与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/JacksonG258/writeinchat/issues/new/choose) · [安全报告](SECURITY.md)

公开反馈请使用虚构的题目和笔迹，勿上传个人答卷或账号信息。

## 许可证

[Apache License 2.0](LICENSE) · [SVG 图标](src/mark.svg) · [PNG 图标](docs/assets/writeinchat.png)

writeinchat 是独立开源项目，与 OpenAI 及 Apple 无隶属关系。
