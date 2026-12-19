# writeinchat

[![English](docs/assets/lang-en.svg)](README.md)

**在 ChatGPT 里直接手写、画图和解题。** 画出脑海中的布局，写下难打的公式，或者把卡住的那一步发回原对话。整个过程不用截图或手动上传。

[快速开始](#快速开始) · [使用指南](docs/guide.zh-CN.md) · [连接与部署](docs/guide.zh-CN.md#连接与部署) · [数据与隐私](docs/guide.zh-CN.md#数据与隐私) · [开发文档](docs/development.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/story-zh-dark.png">
  <img width="100%" src="docs/assets/story-zh-light.png" alt="左侧是点阵纸上的 RIDGE 网页草图，右侧是按草图设计的山景网站首页。">
</picture>

*左侧为实际组件截图，笔迹由程序模拟。右侧为根据草图制作的设计示例，实际回复会随提示和模型变化。*

## 快速开始

在支持应用的 ChatGPT 对话里输入 `@`，选择 **writeinchat**，试试这句话。

> 给我一张点阵纸。等我画好，再按草图写一个适合手机浏览的登山网站首页。

用触控笔或鼠标画好后，点**发送**。想调整布局，可以在原对话里接着说「把标题移到山峰下方」。需要继续画时，直接让它再插入一张纸。

[官网与交互演示](https://writeinchat.app/?lang=zh) · 菜单里找不到 writeinchat 时，可先[连接已有应用或部署自己的私有副本](docs/guide.zh-CN.md#连接与部署)。

## 怎么选用法

| 想做什么 | 可以直接说 | 操作 |
| --- | --- | --- |
| 画图表达想法 | 给我一张白纸，等我发图后帮我简化流程。 | 点「发送」，把当前页作为图片发回对话。 |
| 对比几个方案 | 给我三页等距网格纸。 | 一本最多十页，独立编辑，逐页发送。 |
| 电脑看对话，平板写 | 开启双屏自由书写。 | 两端打开同一张卡，平板点「发送」后传图。 |
| 练习和批改 | 出三道一元一次方程。交卷后只提示第一处错误。 | 每题单独写，最后一张核对同步情况，统一交卷。 |

## 书写工具

浮动工具栏常驻**笔、橡皮、撤销和重做**。点色块可选六种笔色、半透明荧光笔和粗细。橡皮可以擦局部，也可以划过整条笔迹一次擦掉。**清空本页**只影响当前页，点一次撤销就能恢复。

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
