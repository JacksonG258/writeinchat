# 安全问题与隐私报告

如果你发现可以读取他人的手绘图、草稿或答卷、把点评发到其他会话、绕过账号权限，或发现泄露的密钥，请不要在公开 Issue、PR、讨论区或截图中披露细节。

在仓库的 [Security](https://github.com/JacksonG258/writeinchat/security) 页面选择 **Report a vulnerability** 提交私密报告。若入口不可见，可以在普通 Issue 中仅请求维护者提供私下联系渠道，不要附上问题详情。

请提供受影响的版本或提交、使用的模式、预期行为和观察到的影响。只使用你控制的测试账号和虚构答卷。请勿附上真实用户信息、访问令牌、回调密钥、完整日志或数据库导出。

## 部署者注意事项

- 项目依赖可信托管层提供账号身份。不要直接信任公网请求中的身份标头。
- 数据库可能包含多题草稿、加密的双屏中转图片、答卷、题目、点评、账号关联信息、回调地址和签名密钥。请限制访问，提前明确数据保存和删除方式。
- 推送前检查 `git diff --cached`。如果密钥已经提交，请先撤销或轮换受影响的密钥。删除工作区中的文件无法清除旧版本。

## Reporting in English

Use **Report a vulnerability** on the repository’s [Security page](https://github.com/JacksonG258/writeinchat/security). If unavailable, request a private contact method in an issue without describing the vulnerability. Include the affected commit, writing or practice mode, expected behavior and impact. Use accounts you control and synthetic data only. Never share private student work or credentials.
