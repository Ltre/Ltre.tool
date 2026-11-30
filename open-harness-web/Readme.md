# OpenHarnessWeb

> **AI / 开发者必读：在分析项目、修改文件或执行开发任务前，先完整阅读 [AGENTS.md](AGENTS.md)。本 README 不代替其中的约束。**

当前阶段、轮次和完成度统一查看 [doc/dev-progress/](doc/dev-progress/)。本文件只保留稳定入口，不登记或例行更新开发进度；文档就绪不代表功能或基线已验证。

## 从这里开始

1. 阅读 [AI 协作与开发约定](AGENTS.md)，核对用户本次授权范围及分支。
2. 查看[开发进度总表](doc/dev-progress/status.md)及[实际验收状态](doc/dev-progress/acceptance.md)，从当前轮次标记和日志续接；进度变化只在该目录中更新。
3. 对照[50 轮开发总计划](prompt/routemap/OpenHarnessWeb-多轮开发总计划-v1.0.md)、[上篇任务卡](prompt/routemap/OpenHarnessWeb-逐轮任务卡-v1.0.md)、[下篇任务卡](prompt/routemap/OpenHarnessWeb-逐轮任务卡-下篇-v1.0.md)及[验收矩阵](prompt/routemap/OpenHarnessWeb-需求覆盖与验收矩阵-v1.0.md)。
4. 实现相关能力前阅读[完整需求与技术规范](prompt/idea/master/OpenHarnessWeb-完整需求与技术规范-v1.0.md)与实际 Codex 兼容档案；历史裁决见[聊天溯源](prompt/routemap/OpenHarnessWeb-聊天溯源与引用说明-v1.0.md)。

## 固定保存位置

| 内容 | 项目相对路径 |
| --- | --- |
| 计划 | `prompt/routemap/` |
| 进度与验收标记（唯一更新目录） | `doc/dev-progress/status.md`、`acceptance.md`、`Rxx.md` |
| 详细开发日志 | `doc/dev-log/dev-{YYYYMMDD}.md`，每日单文件追加 |
| 问答记录 | `prompt/QA-log/QA-{YYYYMMDD}.clog` |
| 测试脚本/用例/fixtures/配置与独立证据 | `test/`；独立证据可用 `test/evidence/{YYYYMMDD}/Rxx/` |
| 构建产物 | `dist/` |

日期统一使用 Asia/Singapore（UTC+08:00）。详细记录格式、真实时间来源、可见分析摘要及逐文件 `+新增/-删除` 统计规则均见 AGENTS。测试和构建目录在确有工作时建立，不为文档任务生成空产品产物。

## Git 约定

使用用户明确指定且已核对的分支；未指定时沿用当前分支。有明确遗漏/错分支证据时先弹出询问，不能擅自操作分支。每轮结束不自动暂存、提交、推送，交付可复制且内容全面的 Git title/description：两者分别使用独立代码块，字段标签放在块外，复制内容只含正文；同步进度、开发日志及问答。

实际验证后的启动、构建和使用方法保存在 `doc/` 的普通文档，由进度或日志引用；不为一般命令或轮次变化例行修改本文件及 AGENTS。确需重大调整时先请用户确认。`prompt/routemap/` 保留计划定义，实际进度和验收结果只在 `doc/dev-progress/` 维护。
