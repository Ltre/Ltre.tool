# Codex 兼容档案入口

权威状态见 [baseline.json](baseline.json)：**PENDING_VERIFICATION**。R01 没有安装、启动或探测官方 Codex，没有真实版本或 Schema Hash，也未运行 Linux 安全 POC。

修改原生集成前依次阅读本文件、baseline、[安全不变量](security-invariants.md)、[RPC 清单](rpc-allowlist.md)，再阅读实际版本的 Schema / Fixtures / Diff。尚无真实数据的目录不造假占位样本。

- R05：在隔离 Linux 测试环境采集候选版本、二进制 Hash、官方生成 Schema 和最小边界证据。
- R06～R10：按前置门槛补齐真实协议和安全证据；未通过时不标记 VERIFIED_PINNED。
- 所有本轮平台服务和界面均不拥有原生 RPC 控制权。页面预览不是原生连接或登录身份。
- 官方程序、全局 Node/npm、CODEX_HOME 的认证/配置/原生会话均不允许由本项目直接改写。测试不读取认证秘密。
- 运行端部署副本、版本漂移检测及升级/回滚尚未实现，不把此档案当生产放行证明。

对应主规范第 15 章，见[需求基准](../../../prompt/idea/master/OpenHarnessWeb-完整需求与技术规范-v1.0.md)。
