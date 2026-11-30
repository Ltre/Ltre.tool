# 测试入口

从项目根 open-harness-web 运行。所有测试源码、配置和独立证据放本目录，构建产物放 dist/。

- npm run build：先类型检查，生成浏览器与 Gateway 构建。
- npm run test:api：Node/tsx 执行 contract/gateway.test.ts；通过 Fastify inject 验证健康、能力状态、拒绝伪造身份/原生转发、生产禁止预览、请求错误及静态深链/路径边界。静态用例依赖先构建。
- npm run test:e2e：Playwright 启动本项目独立开发/构建服务，检查真实浏览器登录保护、健康代理、工作台布局、主题与刷新、手机抽屉、退出预览、断网恢复和生产限制。配置为 playwright.config.ts，不复用已有服务。
- 默认使用 Playwright Chromium；可先安装 Chromium，或设置 OHW_BROWSER_CHANNEL=chrome 使用现有 Chrome。实际环境与完整命令见当日开发日志。

独立证据位于 evidence/{YYYYMMDD}/R01/：浏览器 JSON 报告及桌面/手机/主题/抽屉/管理截图。artifacts 是失败追踪及运行临时结果，不作为持久验收入口。截图中的手机为浏览器 390×844 视口，不代表真机性能测试。

本轮不运行官方 Codex，不读取认证/原生会话，不验证真实身份、多用户、Linux 隔离或最终 42 项主验收。不要把 R01 PASS 当成这些结果。
