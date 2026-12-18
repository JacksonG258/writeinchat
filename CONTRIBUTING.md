# 参与 writeinchat

欢迎反馈 Apple Pencil 书写、答题板布局和跨设备点评中的问题。只想帮忙测试时，写清一次能复现的操作就很有用。

## 反馈问题

在 [Issues](https://github.com/JacksonG258/writeinchat/issues/new/choose) 选择合适的模板。请说明从哪里打开答题板、使用哪种模式，以及问题出现时的屏幕方向和窗口大小。如果发生在交卷后，请分别描述电脑和 iPad 的表现。

使用虚构的题目和笔迹，例如 `2x + 3 = 9`。上传截图前，请遮去姓名、学校、对话内容和地址栏。请勿发布真实答卷、会话或提交编号、账号信息、回调地址、日志原文和密钥。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。

## 提交改动

1. Fork 仓库，从 `main` 创建自己的分支。使用 Node.js 22.21 或更新版本。首次构建前执行 `npm ci`。
2. 阅读[模块说明](docs/development.md#一页答卷经过哪些模块)。修改 `src/` 中的源文件，构建时会自动生成 `dist/`。
3. 修复问题时尽量补一个能复现它的测试。运行下列检查。

```sh
npm test
git diff --check
git diff --cached --check
git status --short
```

4. 开 PR 时说明用户会看到的变化、验证过的模式和未覆盖的设备。可参考[真机检查清单](docs/development.md#提交改动前的检查)。

## 容易影响现有练习的改动

- 更新组件资源地址时保留旧地址的读取能力。历史消息中的答题板需要继续打开。
- 对话内嵌、单平板和双屏分别验证，特别注意桌面端不要弹出画布。
- 修改交卷或点评时检查重复提交、请求重试、原题保留及账号隔离。测试时请使用本地模拟数据。
- 不提交个人部署清单、源站配置、数据库、构建产物或凭据。新增数据库变更请追加迁移，保留旧迁移。

## English

Fork from `main`, edit the sources and add a regression test when possible. Run the commands above with Node.js 22.21 or newer. In your pull request, describe the user-visible change, modes tested and any device checks still needed. Keep deployment settings, credentials and real student work out of the repository. Use the [security policy](SECURITY.md) to report sensitive issues privately.
