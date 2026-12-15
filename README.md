# 手写答题板

这是在 ChatGPT App 内使用的 Apple Pencil 全屏答题板。两种模式共用答题板和交卷流程，题目和点评留在开启练习的对话里。

## 在 ChatGPT 中试用

### iPad＋显示屏

1. 在电脑上的 ChatGPT 对话里发送 `@手写答题板 开始手写练习，请出一道题`。已有练习时，可以发送 `@手写答题板 获取当前练习连接码`。
2. 在 iPhone 或 iPad 的 ChatGPT App 打开同一条对话，从对话内的「手写答题板」入口打开全屏书写区。若显示连接表单，输入对话中的连接码。选择「iPad＋显示屏」。出题和点评工具只返回文字或答卷原图，答题板由学生主动打开。
3. iPad 默认把空间留给方格纸。想在 iPad 看题时，点「显示题目」。

### 仅 iPad

在 iPad 的 ChatGPT 对话里发送 `@手写答题板 开始手写练习`。从这条对话的「手写答题板」入口打开全屏书写区，选择「仅 iPad」。有题时题目显示在纸张上方，点评出现在原对话。也可以直接自由手写。

已有练习打开后，点答题板右上角的「使用方式」可随时切换。切换保留当前题目和草稿。

两种模式都可以随时交卷。「交卷」保存整页原图，成功后清空纸张，并显示请求点评和 ChatGPT 实际读取答卷的状态。若 ChatGPT 提示批准消息，按提示确认。如果原对话未读取答卷，可以点「请求点评」。同一题可以多次交卷，每次各保存一页。Apple Pencil 留下笔迹，手指滚动纸张。笔粗细和橡皮大小可单独调整。

适用的 ChatGPT Work 云端对话中，可让 ChatGPT 订阅本次练习的 `answer.submitted` 事件，并在交卷时逐步点评。存在订阅时，交卷优先从服务端通知原对话，移动端无需再发一条消息。普通 Chat 会由答题板向当前对话发点评请求，另一设备的对话视图刷新由 ChatGPT 客户端控制。

排查加载故障时，在 iPad 的 ChatGPT 对话中选 `@手写答题板`，发送「运行答题板加载检查，只显示静态诊断卡」。静态卡可见后，再打开正式画布。部署的诊断计数只记录加载阶段及最近发生时间，不包含题目、答卷或账号信息。

旧版侧栏入口仍可读取既有练习。从该入口自动通知原对话需要已经建立的云端 Work 事件订阅。

## 本地检查与托管

使用 Node.js 22 或更新版本。`npm run build` 生成 Cloudflare Worker，`npm test` 检查全屏资源、纯文字出题和点评、账号隔离、交卷去重、签名事件和原图返回。测试使用模拟回调。iPad 上的 Apple Pencil 输入和 ChatGPT 全屏交互需要真机验证。

部署使用支持 MCP 的私有 ChatGPT Site。部署到你自己的 Site 时，更新 `.openai/hosting.json` 的项目 ID 和 `src/server.js` 中的 `boardOrigin`，并保留 `DB` 绑定和 `drizzle` 迁移。`/mcp` 依赖 Sites 验证账号并注入身份标头。用户数据只允许绑定账号访问。事件接口仅接受 OpenAI、ChatGPT 的 HTTPS 回调地址并拒绝重定向。

参考 [平台支持](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support)、[MCP Events](https://developers.openai.com/plugins/build/mcp-events) 和 [ChatGPT Sites 托管](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)。
