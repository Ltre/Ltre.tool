# 开发进度标记文件

先读项目根 [AGENTS.md](../../AGENTS.md)，再核对 [status.md](status.md) 与 [50 轮计划](../../prompt/routemap/OpenHarnessWeb-多轮开发总计划-v1.0.md)。

- `status.md` 是总表：轮次状态、完成轮数/50、验收通过数/42、阻塞、实际分支和下一步。
- 只有获授权开始某轮时才建立 `Rxx.md`，记录任务勾选、真实验收与证据、变更清单、交接和可复制的 Git title/description。
- 详细过程按日追加到 `../dev-log/dev-{YYYYMMDD}.md` 单文件；问答继续进入 `../../prompt/QA-log/QA-{YYYYMMDD}.clog`。
- 状态和验收必须分开；未测试写 `NOT_RUN`，文档维护不计入开发轮次完成量。
- 当前仅建立协作规范与初始进度索引，产品开发尚未开始。
