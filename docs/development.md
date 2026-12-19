# writeinchat 开发指南

[中文首页](../README.zh-CN.md) · [使用指南](guide.zh-CN.md) · [English](development.en.md) · [文档索引](README.md)

writeinchat 在 ChatGPT 对话中嵌入手写组件。用户可以直接发送笔迹、让平板为电脑传图，或在独立题卡上作答。Worker 提供 MCP 工具、组件资源和账号隔离，D1 保存持久状态，ChatGPT 根据对话内容响应。[产品介绍页](index.html) 是独立静态文档。

## 选择工具

| 目标 | 调用方式 |
| --- | --- |
| 新画布 | 每次调用 `insert_canvas` 创建独立画布。 |
| 多页手写本 | `insert_canvases` 的 `count` 为 2～10，逐页发送，支持继续编辑和可选的本机副本。 |
| 双屏自由书写 | 仅调用一次 `open_writing_pad`。电脑和平板打开同一条结果，电脑领取已发送的图片。 |
| 练习 | `create_worksheet` 创建整组题目，`open_question_card` 逐张插入后续题卡。三题优先使用下文的专用工具。 |
| 恢复练习 | `reopen_worksheet` 使用原练习 ID，其他题卡按需逐张重新插入。 |
| 双屏练习 | `begin_practice` 和 `publish_question` 关联电脑上的题目与平板上的答卷。 |

例如 `insert_canvases` 可传 `{"count":3,"paper_style":"isometric","first_message_language":"zh"}`。纸张标识见[纸样表](../src/paper-styles.json)。[纸张选择器](../src/paper-style.js)切换 [CSS 辅助线](../src/design.css)，导出时按页选择是否在笔迹下方合成[纸张背景](paper-export.js)，不改变笔迹历史。

## 对话语言

调用画布工具时，模型根据当前对话首条用户消息填写 `first_message_language`，只传 `zh` 或 `en`。模型无法确定时默认 `en`。插件不读取聊天记录。仅在用户明确要求切换界面语言时调用 `set_writing_language`。后续普通调用、系统语言和题目语言都不会覆盖已保存的选择。

部署前按顺序执行尚未应用的迁移，包括 `0009_chat_language`、`0010_paper_style` 和 `0011_paper_template`。MCP 的 `paper_style` 及预览菜单共用 `src/paper-styles.json`。新记录写入 `paper_template`，读取旧记录时回退至原有的 `paper_style`。手动切换仅保存在当前设备，优先于创建时指定的样式。

D1 按用户与宿主会话标识的组合摘要保存语言和版本号，不保存消息原文。已打开的卡片通过同源本地存储通知切换，同设备的历史卡会优先使用较新的版本。存储受限或跨设备时，旧卡可能保留原语言，新卡以服务端为准。如果宿主未提供稳定的 `openai/session`，插件无法关联历史卡片，依赖模型在每次调用时沿用本对话的语言。

## 自由书写

请求「给我一张白纸」「我想手写回复」时，使用 `insert_canvas`。每次调用生成独立的画布标识，不创建练习或调用点评。自由书写与题卡共用 [画布和全屏控制](../src/sheet.js) 以及 [宿主通信](../src/transport.js)，[自由书写控制器](../src/freehand.js) 负责草稿、休眠和发送。

1. 在新的测试对话中让 ChatGPT 等你画好后以一个特定词开头描述图形，不要提前告诉它图形内容。
2. 写两笔，试着折叠工具栏、撤销、重做、展开全屏。切回内嵌后断网点发送，检查页面仍能编辑。恢复网络后再次发送。
3. 确认只有一次图片回复，内容符合上文要求。再要求出三题，检查原有的统一交卷与批改流程。

### 浏览器验证和文档截图

在 `npm ci` 和 `npm test` 之后执行以下命令。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
npm run test:browser
node scripts/capture-docs.mjs
```

[截图脚本](../scripts/capture-docs.mjs)用 Chromium 加载实际组件，以模拟笔迹生成中英文、明暗两套截图，并从静态介绍页生成封面。提交前检查图片变化。[整页擦除测试](../test/freehand.mjs)检查 WebKit 残留像素。[工具测试](../test/writing-tools.mjs)验证颜色、透明度、整笔擦除和清空撤销。

## 验证一次完整练习

writeinchat 让学生直接在 ChatGPT 原对话里手写解题，交卷时不用截图或手动上传。修改入口、画布或点评流程后，先在支持的 ChatGPT 客户端检查下面两种场景。

- **电脑看解析，iPad 手写。** 同一账号在两端打开同一条对话。电脑保持前台，iPad 选择「平板＋显示器」。写几行后点「交卷」，确认电脑保留原题并收到点评，平板可以接着写下一页。全程无需配对码，电脑也无需展开画布。
- **只用 iPad。** 用「对话内嵌」在消息里写题，滚动查看前面的解析。再用「单平板」测试全屏书写，在支持底部聊天面板的客户端拉起原对话，收起后检查未提交的笔迹是否保留。

## 题目排版

行内公式使用 `$x^2$` 或 `\(x^2\)`，独立公式使用 `$$...$$` 或 `\[...\]`。题目中可使用换行、加粗、行内代码和列表。构建时打包 KaTeX 与字体，题目不会发送到第三方排版服务。遇到不支持的语法时保留原文。

## 多题独立卡片与统一交卷

试着发送「出三道方程，每题单独插入一个答题卡，最后统一交卷」。三题练习优先使用 `prepare_three_cards` 创建试卷，再依次调用 `render_question_1`、`render_question_2`、`render_question_3`。通用工具 `create_worksheet` 一次接收全部 1～10 道题，先显示第一题。宿主需按顺序为余下每题调用一次 `open_question_card`，传同一个 `exercise_id` 和从 2 开始的 `page`。每次调用对应一个独立组件，卡片之间可以插入普通消息。若缺题，可直接说「在这里重新插入这组的第 2 题」。单题或空白纸仅在本机暂存草稿。

- 多题卡片在停笔后自动将笔迹和图片保存到部署实例的 D1。未交卷草稿会保留到交卷或实例清理，浏览器还会尝试暂存同步中的修改。请使用可信的部署实例。
- 在最后一题点「统一交卷」，核对已同步的题数再确认。空白题会标为未作答。若已同步的版本有变化，需再次确认。提交成功后删除服务端草稿，保留答卷，每组只请求一次点评。
- 旧版整张试卷卡片仍按原来的方式交卷。已有实例需按顺序应用所有待执行迁移，部署后刷新工具清单。历史消息不会自动拆分。
- 运行 `npm run preview:worksheet`，打开 `dist/worksheet-demo.html` 试用。这个离线演示用三个 iframe 模拟独立卡片，仅在页面内模拟同步和交卷。

## 在本地检查

准备 Node.js 22.21 或更新版本。在仓库根目录先执行 `npm ci`，再执行 `npm test`。不需要登录 ChatGPT、访问生产数据库或配置 API 密钥。只需打包时运行 `npm run build`。

构建脚本将 HTML、样式、脚本和图标内联到 `dist/server/index.js`。没有部署配置时，构建使用保留的 `.invalid` 示例域名，不生成部署清单。测试通过 Node 内置 SQLite 在内存中运行迁移，并模拟 ChatGPT 的请求与回调。Worker 根路径和本地 `docs/index.html` 提供可手写、换纸和下载 PNG 的浏览器原型。它不会发送消息、访问练习数据库或保留笔迹。真实手写应用仍通过 ChatGPT 的 MCP 接口启动。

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
4. 运行 `npm ci` 和 `npm test`，检查生成的 `dist/.openai/hosting.json`。通过 Site 的发布流程部署 Worker，并使用 [drizzle](../drizzle) 中按编号排列的迁移初始化数据库。已有数据库只应用尚未执行的迁移。
5. 在 ChatGPT 中连接这个 Site 的 `/mcp` 服务，选择插件并发送「打开答题板」。用示例题验证交卷后能在原对话收到点评。若只想检查服务是否运行，`GET /health` 会返回 `{"ok":true}`。

**身份验证** 依赖受信任的托管层验证用户并写入 `oai-authenticated-user-id`。不要直接把接受客户端自填身份头的 Worker 暴露到公网。部署到其他平台时，需自行实现可信认证、数据库绑定与宿主消息桥接。

### 维护已有测试实例

按 [AGENTS.md](../AGENTS.md) 核对目标和访问范围。在干净的测试分支上运行 `npm run site:stage -- <checkout_path> <project_id> <current_live_url>`，把占位符换成 Sites 返回的实际值。[同步脚本](../scripts/stage-site.mjs)对比两个仓库的文件树，把已提交的输入同步到独立的 Site 源码目录。若线上存在独立修改，先检查差异。随后用临时授权在目标目录测试、打包并通过 Sites 发布。GitHub Actions 执行测试，推送本身不会触发 Site 发布。

## 一页答卷经过哪些模块

| 模块 | 负责的工作 |
| --- | --- |
| [freehand.js](../src/freehand.js) · [sheet.js](../src/sheet.js) | 多页手写、编辑副本、发送和组件生命周期。 |
| [freehand-link.js](../src/freehand-link.js) · [relay-server.js](../src/relay-server.js) | 连接状态、中转、单次领取和回执。 |
| [card.js](../src/card.js) · [worksheet.js](../src/worksheet.js) | 题卡恢复、草稿版本与整组交卷。 |
| [server.js](../src/server.js) | 注册工具与组件资源，将题目、会话、答卷和点评绑定到同一账号。 |
| [board.js](../src/board.js) · [solo/board.js](../src/solo/board.js) | 启动选择、双屏状态和单平板入口。独立全屏与内嵌入口分别声明展示模式。 |
| [ink.js](../src/ink.js) · [palette.js](../src/palette.js) | 平滑笔迹、纸面缩放适配、导出、工具栏拖动与粗细调节。 |
| [bridge.js](../src/bridge.js) · [review.js](../src/review.js) | 与 ChatGPT 宿主通信，将答卷引用和用户可见的简短点评请求分开传递。 |
| [receipt.js](../src/receipt.js) | 保留出题消息，展示题干和已经同步的点评。 |

双屏模式优先由前台的出题消息发起点评。约八秒后仍未被接手时，答题端会尝试接手。服务端按答卷去重。ChatGPT 的实际回复时间、键盘和原生聊天面板由客户端控制。

## 数据与隐私

- 普通自由书写按画布暂存未发送的笔迹，仅使用本机存储。存储被禁用时，关闭画布可能丢失草稿。发送时优先通过 `ui/message` 将图片交给当前 ChatGPT 对话，兼容路径使用 ChatGPT 文件上传、`imageIds` 和上下文追问。普通自由书写不向 writeinchat 数据库保存图片或建立答卷。超时后请先核对对话再重试。

- 双屏自由书写在接收端就绪时使用 D1 临时中转加密图片，领取窗口为 16 秒，领取或取消会清空图片字段。物理清理可能晚于过期时间。参见[双屏验证记录](freehand-v032.zh-CN.md)。
- 单题和旧版试卷未提交的笔迹会尝试保存到当前设备的本地存储。切换入口、账号或清理浏览数据前请先交卷。
- 提交时将该页笔迹导出为白底 PNG 或 JPEG。服务端会保存练习、题目、答卷图像、关联账号标识和已同步的点评。ChatGPT 在点评时读取该页图像。
- 使用事件订阅时，服务端还会保存回调地址、签名密钥和失效时间。请限制数据库访问范围。不要把真实答卷、会话信息、凭据或数据库快照放进仓库或问题报告。
- 独立题卡离屏后暂停进度轮询，已同步且未在书写或全屏的题卡可在 60 秒后释放高清画布。关闭页面前请确认已同步。存储不可用时，宿主销毁组件可能导致尚未同步的笔迹丢失。
- 统一交卷成功后删除对应的服务器草稿，题卡显示只读预览。重新打开时仅取回有权访问的那一页。公共仓库没有定时任务。部署方需自行配置保留策略，按顺序删除过期答卷和练习。开启外键后，迁移 0006、0007 分别级联删除附页及草稿。服务器定时清理无法删除设备上的本地副本。

## 提交改动前的检查

- 运行 `npm test` 和 `git diff --check`。修改组件时为新资源分配版本号，并保留旧消息引用的资源地址。
- 在 iPad 的同一会话里分别验证内嵌与单平板。检查 Pencil 落笔、手指滚动、横竖屏切换、撤销重做、键盘与原生聊天层。用虚构题目测试。
- 双屏测试时确认电脑没有弹出画布，题目在交卷后仍可查看，原对话只收到一次点评请求。再验证断网重试不会重复保存。
- 提交前按[贡献指南](../CONTRIBUTING.md)检查暂存文件。截图请遮去私人信息。敏感问题按[安全说明](../SECURITY.md)私下报告。

需要排查旧版宿主差异时，在独立的测试对话中依次发送「测试A」「测试B」「测试C」。它们分别用于对照内嵌、直达全屏和手动展开。测试入口与正式练习分开存储。
