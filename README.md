# 手写答题板

这是在 ChatGPT App 内使用的 Apple Pencil 全屏答题板。两种模式共用答题板和交卷流程，题目和点评留在开启练习的对话里。

## 在 ChatGPT 中试用

### iPad＋显示屏

1. 在电脑上的 ChatGPT 对话里发送 `@手写答题板 开始手写练习，请出一道题`。
2. 在 iPad 打开同一条对话，点「打开全屏答题板」，或发送一次 `@手写答题板 打开全屏答题板`，选择「iPad＋显示屏」。在桌面发下一题或收到点评时，ChatGPT 只显示题目和点评文字，iPad 上已经打开的答题板继续使用同一画布。
3. iPad 默认把空间留给方格纸。想在 iPad 看题时，点「显示题目」。

v0.2.2+sync.1 沿用 v0.2.2 的同对话用法，无需输入连接码。开始练习后，电脑只显示一行状态。让练习对话保持在前台，交卷时由电脑端优先在原对话请求点评。多个标签页只发送一次。电脑没有接到这次交卷时，约四秒后由答题设备发起请求。此时电脑显示新消息的速度取决于 ChatGPT 跨设备同步。

「ChatGPT 已读取答卷」表示原图已被读取。若对话没有显示点评且未确认读取，可在答题板点「请求点评」。旧消息保持原内容，更新后从同一条对话重新打开一次答题板即可使用新版本。

### 仅 iPad

在 iPad 的 ChatGPT 对话里发送 `@手写答题板 开始手写练习并打开全屏答题板`，选择「仅 iPad」。有题时题目显示在纸张上方，点评出现在原对话。也可以直接自由手写。

已有练习打开后，点答题板右上角的「使用方式」可随时切换。切换保留当前题目和草稿。

两种模式都可以随时交卷。「交卷」保存整页原图，成功后清空纸张并在同一条对话请求点评。若 ChatGPT 提示批准消息，按提示确认。如果请求发送失败，可以点「请求点评」。同一题可以多次交卷，每次各保存一页。Apple Pencil 留下笔迹，手指滚动纸张。笔粗细和橡皮大小可单独调整。

排查加载故障时，在 iPad 的 ChatGPT 对话中选 `@手写答题板`，发送「运行答题板加载检查，只显示静态诊断卡」。静态卡可见后，再打开正式画布。部署的诊断计数只记录加载阶段及最近发生时间，不包含题目、答卷或账号信息。

旧版侧栏入口仍可读取既有练习。从该入口自动通知原对话需要已经建立的云端 Work 事件订阅。

## 本地检查与托管

使用 Node.js 22 或更新版本。`npm run build` 生成 Cloudflare Worker，`npm test` 检查全屏资源、纯文字出题和点评、账号隔离、交卷去重、签名事件和原图返回。测试使用模拟回调。iPad 上的 Apple Pencil 输入和 ChatGPT 全屏交互需要真机验证。

部署使用支持 MCP 的私有 ChatGPT Site。部署到你自己的 Site 时，更新 `.openai/hosting.json` 的项目 ID 和 `src/server.js` 中的 `boardOrigin`，并保留 `DB` 绑定和 `drizzle` 迁移。`/mcp` 依赖 Sites 验证账号并注入身份标头。用户数据只允许绑定账号访问。事件接口仅接受 OpenAI、ChatGPT 的 HTTPS 回调地址并拒绝重定向。

参考 [平台支持](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support)、[MCP Events](https://developers.openai.com/plugins/build/mcp-events) 和 [ChatGPT Sites 托管](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)。
