![writeinchat · 在 ChatGPT 里，手写每一步](docs/assets/cover.png)

# writeinchat

**在 iPad 上用 Apple Pencil 写解题过程，交卷后回到原来的 ChatGPT 对话看逐步点评。** 不用截图、传文件，也不用把公式重新打一遍。

*Handwrite your solution on iPad. Get step-by-step feedback in the same ChatGPT conversation.*

[English](docs/english.md) · [开始练习](#开始练习) · [自己部署](docs/development.md#部署到自己的-chatgpt-site) · [数据与隐私](docs/development.md#数据与隐私) · [参与贡献](CONTRIBUTING.md) · [Apache-2.0](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/board-dark.png">
  <img width="100%" src="docs/assets/board-light.png" alt="手写答题板示例。学生把 2x + 3 = 9 逐行化简到 x = 3，底部是可移动的笔、橡皮和撤销工具。">
</picture>

## 开始练习

**已经连接插件？** 在 iPad 上打开 ChatGPT，按下面三步试一道题。

**第一次来？** 如果你的插件列表里没有 writeinchat，可以[下载源码](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip)，按[部署指南](docs/development.md#部署到自己的-chatgpt-site)在自己的 ChatGPT 账号中创建副本。公开 Site 的链接无法直接安装个人账号托管的插件，详见 [OpenAI 的插件分享说明](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)。

1. 在 ChatGPT 里输入 `@`，选中 **writeinchat**，试着发一句话。

   > 请出一道一元一次方程，打开答题板。等我交卷后，先帮我找出第一处错误，给个提示。

2. 在 iPad 里打开这条对话，选择答题方式。可以只写到卡住的那一步。
3. 点 **交卷**。答卷保存成功后纸面自动清空，ChatGPT 会在原对话里结合原题点评。可以继续问「为什么这一步要变号？」。

![启动页的三种答题方式](docs/assets/modes.png)

| 想怎么练 | 选哪种方式 | 怎么用 |
| --- | --- | --- |
| 随手算两行 | **对话内嵌** | 直接在消息卡片里写，前后消息仍在同一页。 |
| 只带了 iPad | **单平板** | 全屏写题，从底部原生聊天栏查看对话或追问。手势表现取决于 ChatGPT 客户端。 |
| 桌上有电脑 | **平板＋显示器** | 两端登录同一账号，打开同一条对话。电脑留在前台看题和点评，iPad 全屏书写，无需配对码。 |

## 写到一半也能交卷

- **只想确认某一步**。写下已有思路就能提交，也可以不出题，直接把问题和推导写在纸上。
- **工具栏挡住了算式**。点六点手柄收起工具栏，按住手柄拖动。笔和橡皮的粗细可以分别调节。
- **题目很长**。在顶部题干上滑动阅读。双屏模式默认留出纸面，点「显示题目」即可在 iPad 上看题。
- **晚上练习**。界面跟随系统切换深浅色。交卷时只导出白底笔迹，网格和工具栏都不会出现在答卷里。

<details>
<summary>已经交卷，电脑还没有看到点评？</summary>

将电脑上的原对话保持在前台，稍等片刻。在出题消息中点「查看原题」可找回题目和已同步的点评。如果出现「请求点评」，点一次即可，也可以在原对话发送「请点评我刚交的手写答卷」。跨设备消息的显示速度取决于 ChatGPT 客户端。

</details>

<details>
<summary>想换一种答题方式？</summary>

先提交当前页，再在同一对话里选中 writeinchat，发送「打开答题板」。未提交的笔迹可能不会跟随你切换画布或设备。

</details>

## 本地开发

使用 Node.js 22.21 或更新版本。项目使用原生 JavaScript、Canvas 2D 和 Node 内置测试工具，无需安装第三方依赖。

```sh
git clone https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm test
```

这条命令会先构建组件，再用内存数据库和模拟回调测试书写、交卷、原题保留、点评同步和账号隔离。完整的手写体验需要支持 MCP 的 ChatGPT 宿主。

## 参与测试与开发

欢迎在 [Issues](https://github.com/JacksonG258/writeinchat/issues/new/choose) 反馈使用体验。请写明设备、系统、答题模式和复现步骤，用虚构的题目代替个人答卷。涉及越权、隐私泄露或密钥的问题，请按[安全说明](SECURITY.md)私下报告。

- [贡献指南](CONTRIBUTING.md) · [开发与部署](docs/development.md)
- [SVG 图标](src/mark.svg) · [PNG 图标](docs/assets/writeinchat.png)

## 许可证

writeinchat 使用 [Apache License 2.0](LICENSE) 开源。writeinchat 是独立项目，与 OpenAI 及 Apple 无隶属关系。
