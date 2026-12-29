# writeinchat

[![English](docs/assets/lang-en.svg)](README.md)

**在 ChatGPT 对话里，直接动笔。** 用笔画出想改的网页布局，标出动画路径，或写下推导。点「发送」，ChatGPT 就能在原对话里看到这一页。省去截图、切换应用和手动上传的步骤。

[在 ChatGPT 中打开](https://chatgpt.com/plugins/plugin_asdk_app_sites_2ed4a31231b88191833c7ab47d7516fb) · [在浏览器里试写](https://writeinchat.app/?lang=zh) · [使用指南](docs/guide.zh-CN.md) · [自行部署](docs/guide.zh-CN.md#连接与部署) · [数据与隐私](docs/guide.zh-CN.md#数据与隐私)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/story-zh-dark.png">
  <img width="100%" src="docs/assets/story-zh-light.png" alt="左侧是点阵纸上的 RIDGE 网页草图，右侧是按草图设计的山景网站首页。">
</picture>

*左侧为实际组件截图，笔迹由程序模拟。右侧为根据草图制作的设计示例，实际回复会随提示和模型变化。*

## 快速开始

1. 在支持应用的 ChatGPT 中连接 **writeinchat**。回到要继续的对话，输入 `@` 选中它。
2. 说「给我一张点阵纸。等我发来草图，再把它写成适合手机浏览的登山网站首页。」
3. 用 Apple Pencil、手指或鼠标画好，点**发送**。接着说「把标题移到山峰下方」，在原对话里继续修改。

只想试试笔触？[官网试写](https://writeinchat.app/?lang=zh#demo)可以预览和下载 PNG。笔迹只在当前网页中，刷新会清空。ChatGPT 入口是否可用取决于账号和工作区。

## 电脑看对话，iPad 动笔

在电脑上说「开启双屏自由书写」，让接收卡保持在前台。用相同账号和工作区在 iPad 上打开**同一条对话里的同一张卡**。只需开启一次。平板点「发送」后才传图，电脑端的对话刷新速度取决于客户端。[双屏操作与恢复](docs/guide.zh-CN.md#双屏书写)

## 让 ChatGPT 先画出参考框

在支持引导画布的版本中，描述不清位置或轨迹时，ChatGPT 可以给出网页、手机、运动路径或坐标轴参考框。也可以直接说「我想画按钮展开的路线，给我一张运动路径画板」。双屏时，电脑可以请求更新同一张画板的参考框。已有未发送的笔迹时，新参考框会等待，避免错位。

功能取决于所连接的版本。主分支自建实例可能暂时没有引导画布和新版交卷流程。

## 怎么选用法

| 想做什么 | 可以直接说 | 操作 |
| --- | --- | --- |
| 画图表达想法 | 给我一张白纸，等我发图后帮我简化流程。 | 点「发送」，把当前页作为图片发回对话。 |
| 对比几个方案 | 给我三页等距网格纸。 | 一本最多十页，独立编辑，逐页发送。 |
| 电脑看对话，平板写 | 开启双屏自由书写。 | 两端打开同一张卡，平板点「发送」后传图。 |
| 练习和批改 | 出三道一元一次方程。交卷后只提示第一处错误。 | 每题单独写，最后一张核对同步情况，统一交卷。 |

## 书写工具

浮动工具栏常驻**笔、橡皮、撤销和重做**。点色块可选六种笔色、半透明荧光笔和粗细。新版用圆圈显示橡皮范围。橡皮可以擦局部，也可以划过整条笔迹一次擦掉。**清空本页**只影响当前页，点一次撤销就能恢复。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/tools-zh-dark.png">
  <img width="720" src="docs/assets/tools-zh-light.png" alt="展开的书写选项、手绘三角形和荧光标记的公式。">
</picture>

## 每页都能换纸

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/papers-zh-dark.png">
  <img width="720" src="docs/assets/papers-zh-light.png" alt="等距网格上的立方体草图和十二种纸张的预览菜单。">
</picture>

点全屏旁的纸张图标可以换纸，已有笔迹保持不变。拖动工具栏的六点手柄可以挪动位置，轻点即可折叠。纸张菜单底部可切换「发送时包含背景」。五线谱、书法格、坐标纸等默认随笔迹发送。

[十二种纸张](docs/guide.zh-CN.md#纸张与工具) · [保留可编辑副本](docs/guide.zh-CN.md#自由书写) · [双屏书写](docs/guide.zh-CN.md#双屏书写)

## 手写练习与点评

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/practice-zh-dark.png">
  <img width="600" src="docs/assets/practice-zh-light.png" alt="单题答题卡中显示公式 2x + 3 = 9、手写步骤和交卷按钮。">
</picture>

写完点**交卷**。你可以要求只给提示、检查某一步，或讲完整个过程。多题练习会在停笔后自动把草稿同步到部署方的数据库。普通自由书写的未发送草稿则尽量保存在当前设备。[了解保存方式](docs/guide.zh-CN.md#数据与隐私)

打开练习答题板时，可以选择**对话内嵌、单平板或平板＋显示器**。新版在支持图片消息的客户端直接把答卷图片发回原对话，点评要求单独传递。旧客户端可能附带简短文字。

## 本地体验

使用 Node.js 22.21 或更高版本。测试使用内存 SQLite 和模拟的 ChatGPT 宿主。

```sh
git clone --branch main https://github.com/JacksonG258/writeinchat.git
cd writeinchat
npm ci
npm test
npm run preview:worksheet
```

在本地打开 `dist/worksheet-demo.html` 体验独立题卡，打开 [docs/index.html](docs/index.html) 在首页试写、换纸并下载 PNG。演示笔迹会在刷新后重置。向真实对话发送图片需要连接支持的宿主。

[文档索引](docs/README.md) · [开发指南](docs/development.md) · [参与贡献](CONTRIBUTING.md) · [报告问题](https://github.com/JacksonG258/writeinchat/issues/new/choose) · [安全说明](SECURITY.md) · [Apache 2.0](LICENSE)

本项目独立开源，与 OpenAI 和 Apple 无隶属关系。
