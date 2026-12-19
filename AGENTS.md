# writeinchat 测试版发布约定

完成测试版功能、界面或修复后，默认在同一任务中自动更新当前用户已有的私有 writeinchat ChatGPT Site 并验证结果，无需用户再次要求。仅讨论、文档变动、尚未完成或用户要求仅本地时不发布。

- 适用于 dev 和 codex/*。不要由此更新 main、朋友的 Cloudflare 生产服务、审核版、其他人的 Site 或访问权限。GitHub 推送和 Site 发布分开处理。
- 运行 npm test，对受影响的交互做浏览器验证。新出现的失败先修复，已有失败报告复现情况。提交本次要发布的代码，不带入无关修改。
- 按 Sites 技能定位用户拥有、仅本人可见的 writeinchat，核对插件关联、项目 ID、URL 和版本。用短期凭据和官方 helper 打开独立的 Site 源码 checkout，不将令牌或个人配置写入本仓库或 CI。
- 在本仓库执行 `npm run site:stage -- <checkout_path> <project_id> <current_live_url>`。若发现线上独有修改，先核对合并，不直接覆盖。若源码一致，确认对应版本已经部署。
- 在目标 checkout 按 Sites 技能安装依赖，通过 helper 运行 npm test、构建打包并发布到原私有 Site。保留 D1、MCP、域名和权限，检查迁移。确认部署终态、线上版本和相关 MCP 工具。报告版本、链接和验证限制。权限不足时说明未发布原因，不改为公开或新建站点。
