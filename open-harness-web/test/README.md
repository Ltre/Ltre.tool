# 测试入口

从open-harness-web项目根运行；源码/配置/fixtures和独立证据放test/，构建产物放dist/。当前用例对应R02，在同一产品实现上覆盖有效的R01布局/主题/路由回归。

- npm run build：Gateway/契约、成员与后台Vue应用及测试类型检查，输出dist/node、dist/web、dist/admin。
- npm run test:api：11项Node/tsx用例，通过Fastify请求验证真实初始化/身份、密码哈希、两站Cookie与授权、CSRF/来源、登录限流、logout/轮换/过期/停用、属主/参数校验、SQLite重启/未来Schema阻断及静态深链/私有路径。依赖先构建。
- npm run test:e2e：9项Playwright真实Chrome/Chromium用例，启动双站开发服务和双站构建测试服务，验证登录失败重试、会话保存/刷新/重新登录、主题/手机、后台独立登录/保存、登出/跨用户、健康恢复与开发文件可见范围。
- 默认Playwright Chromium，可先安装；已有Chrome时设置OHW_BROWSER_CHANNEL=chrome。本次使用现有Chrome，没有安装浏览器。
- test/helpers/e2e-server.ts仅在test/.runtime/R02/创建独立随机测试数据库并加载明确测试身份；产品启动/初始化不会导入fixtures，不存在默认产品账号。
- 开发服务使用5174/5176和4312/4314，构建HTTP测试站点4311/4313；不复用用户进程。实际生产TLS/域名部署仍未执行。
- 浏览器网络trace关闭，避免把认证Cookie/CSRF记录进归档；保留截图、最终JSON及非敏感的失败报告。测试密码只属于隔离fixture，不在普通日志/QA复写或显示。

R01历史证据保留在evidence/20261130/R01/。R02当前证据在evidence/{YYYYMMDD}/R02/，日期Asia/Singapore；artifacts和.runtime为忽略的临时结果/自有测试数据，不能作为真实原生或生产认证样本。

本轮仍不调用官方Codex，不读取认证/原生会话，不验证Linux UID/沙盒或最终42项主验收；手机视口不代表真机性能。详细失败与复验、环境和完整命令进入每日开发日志。
