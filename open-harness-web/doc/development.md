# 本地开发、构建与 R01 验证

工作目录为 `open-harness-web/`。本入口对应已实际执行的 R01 工程；当前完成范围及证据见 [R01](dev-progress/R01.md)，后续以进度目录为准。

## 环境与安装

- 已验证：Windows、Node.js 24.17.0、npm 12.0.2、Chrome；项目限定 Node 24 LTS 系列。
- 依赖精确版本在 package.json/package-lock.json，安装只写项目本地 node_modules，不安装或更改全局 Node/npm/Codex。

```sh
cd open-harness-web
npm ci
npm run dev
```

打开 http://127.0.0.1:5173。开发命令同时启动 Fastify（127.0.0.1:4310）和 Vite（127.0.0.1:5173）；前端支持 HMR，修改后端后重启命令。Ctrl+C 停止本次进程。服务默认仅监听回环地址。

登录页读取真实健康状态；点“预览工作台”可查看空工作台、手动切换回显占位与文件/任务页签、使用手机抽屉、切换主题、查看管理初始化表单。预览只记非敏感显示偏好，不产生登录身份。用户名/密码与发送、新会话、上传、保存等尚未实现的操作均明确禁用，不提供真实账号登录。初始化名称可试填，刷新即清空，不保存或启动原生连接。

开发端口可用 OHW_PORT、OHW_WEB_PORT 调整，Vite 自动代理 /health 和 /api。设置 OHW_WORKBENCH_PREVIEW=0 可关闭开发界面预览。客户端只读 /health 和 /api/v1/bootstrap；其余业务请求未登录一律拒绝，登录服务返回 AUTH_NOT_CONFIGURED。

## 构建与本地生产模式

```sh
npm run build
npm start
```

产物全部进入 dist/web 与 dist/node，包括 source map；npm start 使用 Fastify 提供静态页面和已知前端路由刷新，地址 http://127.0.0.1:4310。生产模式没有可用登录服务，显示登录页且不开放工作台预览；OHW_WORKBENCH_PREVIEW=1 会使启动失败。未知 API、丢失资源和源码路径不会被 HTML 回退掩盖。这里尚未实现 Linux/systemd 部署、身份或执行服务，不是生产放行。

## 验证

```sh
npm run typecheck
npm run build
npm run test:api
npm run test:e2e
```

浏览器测试需 Chromium：可预先运行 npx playwright install chromium；已有 Chrome 时本次实际使用以下 PowerShell 命令，未下载或修改用户浏览器：

```powershell
$env:OHW_BROWSER_CHANNEL='chrome'
npm run test:e2e
```

测试自动在 4311（构建版）和 4312/5174（开发版）启动并停止独立服务，端口需空闲；不会复用其他进程。默认依次运行，截图和报告进入 test/evidence/{YYYYMMDD}/R01，日期采用 Asia/Singapore。受限执行环境需允许本机套接字与浏览器启动，否则记录环境阻塞，不能记成验证通过。测试说明见 [test/README](../test/README.md)。

## 后续接续

R02 在同一工作台接真实 SQLite WAL、Web 登录与持久会话，替换当前能力状态与路由授权。兼容基线仍为 [PENDING_VERIFICATION](../docs/compat/codex/baseline.json)，没有真实 Codex/Schema 或 Linux 隔离证明；原生连接遵循 R05～R10 门槛。

开发参考：[Vite](https://vite.dev/guide/)、[PrimeVue 4](https://v4.primevue.org/configuration/)、[Tailwind Vite 集成](https://tailwindcss.com/docs/installation/using-vite)、[Fastify](https://fastify.dev/docs/latest/Reference/Server/)。实际版本由锁文件决定。
