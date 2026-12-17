# writeinchat 开发指南

[返回首页](../README.zh-CN.md) · [English](english.md)

## 先验证一次完整练习

writeinchat 让学生直接在 ChatGPT 原对话里手写解题，交卷时不用截图或手动上传。修改入口、画布或点评流程后，先在支持的 ChatGPT 客户端检查下面两种场景。

- **电脑看解析，iPad 手写。** 同一账号在两端打开同一条对话。电脑保持前台，iPad 选择「平板＋显示器」。写几行后点「交卷」，确认电脑保留原题并收到点评，平板可以接着写下一页。全程无需配对码，电脑也无需展开画布。
- **只用 iPad。** 用「对话内嵌」在消息里写题，滚动查看前面的解析。再用「单平板」测试全屏书写，在支持底部聊天面板的客户端拉起原对话，收起后检查未提交的笔迹是否保留。

## 多题练习与重新插入

在支持新版工具的对话中，试着发送「出三道方程，每题独立画布，统一交卷」。用 `create_worksheet` 一次传入 1 到 10 道题。每题都有独立笔迹和撤销记录。单独传入一个空字符串可以插入空白纸。

- 「再出一道题」可直接插入新卡片。`publish_question` 也会为已有练习的新题插入独立卡片，上一题无需先交卷。
- 「把刚才那组题放到这里」用 `reopen_worksheet` 和原 `exercise_id` 插入新卡片。同一浏览器存储可用时会读取未提交草稿。它不会同步两张已打开卡片之间的实时笔迹。
- 统一交卷的范围是同一张卡片中的题目。漏题可返回继续写，或确认交空白页。只发送一次点评请求，按题号返回题干和对应图片。
- 更新已有实例时先应用 `drizzle/0006_worksheets.sql`，再部署并刷新 MCP 工具清单。旧消息仍使用原资源地址。

本地运行 `npm run preview:worksheet`，打开 `dist/worksheet-demo.html`。演示页模拟宿主，只在浏览器预览交卷图片。

## 在本地检查

准备 Node.js 22.21 或更新版本。在仓库根目录执行 `npm test`。不需要登录 ChatGPT、访问生产数据库或配置 API 密钥。只需打包时运行 `npm run build`。

构建脚本将 HTML、样式、脚本和图标内联到 `dist/server/index.js`。没有部署配置时，构建使用保留的 `.invalid` 示例域名，不生成部署清单。测试通过 Node 内置 SQLite 在内存中运行迁移，并模拟 ChatGPT 的请求与回调。直接打开 HTML 模板或访问 Worker 根路径无法启动答题板。

## 部署到自己的 ChatGPT Site

需要支持 MCP 和 D1 的 ChatGPT Site，以及创建插件的权限。仅运行本地测试可以跳过本节。部署后使用的是当前账号自己的实例，练习数据和后续更新都独立于其他实例。

### 用 ChatGPT 创建副本

在电脑上的 ChatGPT 新对话中，上传 [GitHub 源码 ZIP](https://github.com/JacksonG258/writeinchat/archive/refs/heads/main.zip)，选择 Sites 并发送下面的请求。这个 ZIP 包含完整项目，不能直接导入「添加插件 ZIP」入口。

> 请检查压缩包里的 writeinchat 项目，按 docs/development.md 在我的账号下创建一个新的私有 ChatGPT Site。使用支持 MCP 和 D1 的 Worker 托管，配置新项目的 ID 和源站，保留 DB 绑定和 drizzle 迁移，运行 npm test。测试通过后私有发布，并给我这个实例的插件安装或连接入口。不要覆盖已有项目。

发布后，在同一账号的 iPad 上连接插件并发送「打开答题板」。如果没有创建或连接权限，先检查 [Sites 和插件的可用条件](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)。跨账号安装仍受平台限制。

### 手动配置

1. 在自己的 Site 中启用 MCP，保留 `DB` 数据库绑定。记录 Site 的项目 ID 和 HTTPS 源站地址。
2. 将 [hosting.example.json](../.openai/hosting.example.json) 复制为 `.openai/hosting.json`，把 `YOUR_SITE_PROJECT_ID` 替换成自己的项目 ID。
3. 创建 `.openai/board-origin.txt`，写入一行源站地址，例如 `https://your-site.example.com`。请换成你的真实地址，不带路径、末尾斜线或 `/mcp`。GitHub 源码仓库会忽略这两个文件。请把它们保留在你自己的 Site 构建环境中，并按托管要求在私有部署项目中保存部署清单。
4. 运行 `npm test`，检查生成的 `dist/.openai/hosting.json`。通过 Site 的发布流程部署 Worker，并使用 [drizzle](../drizzle) 中按编号排列的迁移初始化数据库。已有数据库只应用尚未执行的迁移。
5. 在 ChatGPT 中连接这个 Site 的 `/mcp` 服务，选择插件并发送「打开答题板」。用示例题验证交卷后能在原对话收到点评。若只想检查服务是否运行，`GET /health` 会返回 `{"ok":true}`。

**身份验证** 依赖受信任的托管层验证用户并写入 `oai-authenticated-user-id`。不要直接把接受客户端自填身份头的 Worker 暴露到公网。部署到其他平台时，需自行实现可信认证、数据库绑定与宿主消息桥接。

## 一页答卷经过哪些模块

| 模块 | 负责的工作 |
| --- | --- |
| [server.js](../src/server.js) | 注册工具与组件资源，将题目、会话、答卷和点评绑定到同一账号。 |
| [board.js](../src/board.js) · [solo/board.js](../src/solo/board.js) | 启动选择、双屏状态和单平板入口。独立全屏与内嵌入口分别声明展示模式。 |
| [ink.js](../src/ink.js) · [palette.js](../src/palette.js) | 平滑笔迹、纸面缩放适配、导出、工具栏拖动与粗细调节。 |
| [bridge.js](../src/bridge.js) · [review.js](../src/review.js) | 与 ChatGPT 宿主通信，将答卷引用和用户可见的简短点评请求分开传递。 |
| [receipt.js](../src/receipt.js) | 保留出题消息，展示题干和已经同步的点评。 |

双屏模式优先由前台的出题消息发起点评。约八秒后仍未被接手时，答题端会尝试接手。服务端按答卷去重。ChatGPT 的实际回复时间、键盘和原生聊天面板由客户端控制。

## 数据与隐私

- 未提交的笔迹会尝试保存到当前设备的本地存储。切换入口、账号或清理浏览数据前请先交卷。
- 提交时将该页笔迹导出为白底 PNG 或 JPEG。服务端会保存练习、题目、答卷图像、关联账号标识和已同步的点评。ChatGPT 在点评时读取该页图像。
- 使用事件订阅时，服务端还会保存回调地址、签名密钥和失效时间。请限制数据库访问范围。不要把真实答卷、会话信息、凭据或数据库快照放进仓库或问题报告。
- 交卷后清空的是本地画布。当前没有定时清理已提交答卷的任务。面向其他用户提供服务前，请明确告知保存期限和删除方式，并落实相应的数据清理流程。

## 提交改动前的检查

- 运行 `npm test` 和 `git diff --check`。修改组件时为新资源分配版本号，并保留旧消息引用的资源地址。
- 在 iPad 的同一会话里分别验证内嵌与单平板。检查 Pencil 落笔、手指滚动、横竖屏切换、撤销重做、键盘与原生聊天层。用虚构题目测试。
- 双屏测试时确认电脑没有弹出画布，题目在交卷后仍可查看，原对话只收到一次点评请求。再验证断网重试不会重复保存。
- 提交前按[贡献指南](../CONTRIBUTING.md)检查暂存文件。截图请遮去私人信息。敏感问题按[安全说明](../SECURITY.md)私下报告。

需要排查旧版宿主差异时，在独立的测试对话中依次发送「测试A」「测试B」「测试C」。它们分别用于对照内嵌、直达全屏和手动展开。测试入口与正式练习分开存储。
