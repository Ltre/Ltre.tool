# OpenHarnessWeb

OpenHarnessWeb 是 Ltre.tool 中面向家庭 Linux 中央电脑的多用户 AI Harness Web 子项目。家庭成员通过电脑或手机浏览器使用统一工作台，由中央电脑承载 Codex App Server、任务执行、会话数据、文件处理与预览。

## 项目目标

提供接近 Codex 原生交互的浏览器体验，让家庭成员使用各自独立的会话和工作区，并在同一台中央电脑上运行多个任务。模型推理由对应 Codex/ChatGPT 账号提供。

## 功能范围

以下为需求规范确定的建设范围，具体功能以实际实现和验收结果为准。

- 会话创建、恢复、搜索、分组、置顶、归档和回收。
- 聊天、模型与推理强度选择、工具及 Diff 展示、审批和可见任务队列。
- 原生结构回显与 Markdown 日志回显两个独立视图。
- 会话工作区网盘、上传下载、消息附件、文件预览及规则/技能管理。
- 多用户权限、资源配额、管理审计和版本兼容维护。

## 技术方案

| 部分 | 选定方案 |
| --- | --- |
| 前端 | Vue 3、TypeScript、Vite、Pinia、Vue Router |
| 界面 | PrimeVue、Tailwind CSS、统一 Codex 风格主题 |
| 后端 | Node.js、TypeScript、Fastify |
| 数据与实时通信 | SQLite WAL、会话文件存储、WebSocket 与 HTTP 补传 |
| Codex 集成 | 官方 App Server 本地 stdio 协议 |
| 部署目标 | Linux、systemd、HTTPS 反向代理 |

详细功能边界与架构见[完整需求与技术规范](prompt/idea/master/OpenHarnessWeb-完整需求与技术规范-v1.0.md)。

## 开发与协作

了解项目后，参与开发或维护前请完整阅读 [AGENTS.md](AGENTS.md)。阅读顺序、进度入口、固定保存位置、日志、测试及 Git 约定统一在该文件说明，本 Readme 不重复展开。
