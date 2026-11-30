# OpenHarnessWeb 开发进度总表

> 初始化日期：2026-11-30（Asia/Singapore）。当前任务：前后台双域名需求与后台排期确认（非开发轮次）；R01原范围已完成。

## 当前状态

- 产品开发：已获授权开始；最近完成轮次：[R01](R01.md)，DONE/PASS；下一待授权轮次：R02。
- 计划：[50 轮 / 75 小时总计划](../../prompt/routemap/OpenHarnessWeb-多轮开发总计划-v1.0.md)。
- 实现完成度：**1/50 轮（2%）**；NOT_STARTED=49，IN_PROGRESS=0，DONE=1，PARTIAL=0，BLOCKED_ENV=0，BLOCKED_TECH=0。此百分比仅按轮次计数。
- 首版验收：**0/42 项通过**；NOT_RUN=42，PASS=0，FAIL=0，BLOCKED=0；见[实际验收状态](acceptance.md)；[计划矩阵](../../prompt/routemap/OpenHarnessWeb-需求覆盖与验收矩阵-v1.0.md)仅作定义。
- Codex 兼容基线：PENDING_VERIFICATION；已建立占位档案、尚未实测正式基线，不把当前编写规范当成安全 POC。
- 本次观察的实际分支：`dev/2611-s1-Q1`；用户本次未指定其他分支，无具体错分支证据，沿用当前分支；此记录不是以后固定分支的指令。
- 本次起始 HEAD：`95ea61fb7b850a5fe29516266a07788a817249c0`（本次讨论开始时已有提交）；本任务未创建提交。
- 任务边界：只确认并留档新需求、调整相应计划定义与复验安排；不启动R02或改产品代码，子项目AGENTS/Readme保持原样。
- 当前待办：R02前后台独立站点、登录/最小后台初始化与持久会话；R01同站管理预览需迁出。双域名新要求NOT_RUN，R01旧PASS只覆盖原范围。

## 最近记录

- 工作类型：DOC-20261130-09，前后台双域名需求确认；[变更记录](../../prompt/routemap/change-requests/20261130-前后台独立域名与后台开发安排.md)。R01历史构建/API/浏览器证据保留，不证明双域名已实现。
- [详细日志](../dev-log/dev-20261130.md)。
- [本次问答](../../prompt/QA-log/QA-20261130.clog)。
- [进度目录说明](ReadMe.md)；R01 已建立，其余轮次未预建空标记。

## 50 轮完成标记

下表依据当前上下篇任务卡，R01 已完成，其余轮次尚未开始；没有测试结果或交付物证据的轮次不能记 DONE/PASS。日期统一为初始化日，后续以对应 Rxx.md 的真实更新时间与证据为准。

| 轮次 | 计划主要目标 | 实现状态 | 验收状态 | 轮次标记 / 证据 |
| --- | --- | --- | --- | --- |
| R01 | 第一轮就能启动的完整工作台框架 | DONE | PASS | [R01](R01.md) / 2026-11-30；[验证证据](../../test/evidence/20261130/R01/checks.json) |
| R02 | 真实 Web 登录与可保存的会话 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R03 | 同一工作台跑通消息、任务和两个回显视图 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R04 | 基础网盘真实落盘并接入主体界面 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R05 | Linux 预检、候选版本与最小调用边界 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R06 | 在工作台内完成真实 Codex 文本对话闭环 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R07 | 同 UID 会话、Worker 与宿主工具的访问隔离 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R08 | 安全编辑可信工具与间接执行攻击 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R09 | FD 级安全路径与 Broker/Worker 隔离原型 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R10 | 受控执行与双 UID/双会话门槛裁定 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R11 | 统一授权与最小特权 Broker 正式接口 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R12 | 每 UID Supervisor 与每会话 Worker 生命周期 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R13 | 初始化、客户端名锁定与后台原生认证服务 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R14 | 资源配额和持久任务调度 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R15 | 数字会话目录、真实 Thread 与历史恢复 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R16 | 完整会话管理与可恢复删除 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R17 | 模型、强度、双模式策略和条件回退能力 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R18 | 正式 turn、队列控制、追加与中断 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R19 | 审批归属、权限天花板与唯一决定 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R20 | 事件可靠追加、高水位与崩溃恢复 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R21 | 原生投影、Markdown 日志与独立日志 API | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R22 | 授权实时补传、背压和原生状态对账 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R23 | 多用户 API 端到端回归与早期功能归并 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R24 | 统一主题、登录设置与响应布局补强 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R25 | 完整会话导航与模型/消息输入 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R26 | 原生消息、工具输出、计划与 Diff | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R27 | 可见队列与审批多标签体验完善 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R28 | 独立双回显的轮转、查找与恢复体验 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R29 | 长会话虚拟化与可测性能预算 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R30 | 已有多用户工作台综合联调里程碑 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R31 | fileId 与可靠流式上传 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R32 | workspace 文件操作与编辑冲突 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R33 | 批次上传界面与消息附件 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R34 | 下载、目录打包与 shared 交付 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R35 | 安全 ZIP 检查与 FD 级解压 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R36 | 完整网盘界面与交付物分区 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R37 | 基础预览与高风险内容策略 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R38 | 受限 Office 预览与 Word 两种格式 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R39 | 演示与表格格式补齐 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R40 | 规则技能仓库与会话生效 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R41 | 管理员指导与技能跨会话门槛 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R42 | 后台身份、认证、策略与配额界面 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R43 | 全员聊天、风险审计与任务干预 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R44 | 基线采集、漂移和兼容 runner | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R45 | 候选版隔离与原生数据兼容回归 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R46 | 最终安装包、真实预检与备份恢复 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R47 | 版本切换、回滚与卸载门槛 G3 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R48 | 验收 17.1～17.4 与持续观测启动 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R49 | 满 24 小时分析、故障回归与手册 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |
| R50 | 零破坏验收与全矩阵发布裁定 G4 | NOT_STARTED | NOT_RUN | 未建立 / 未执行 |

## 更新要求

开始、部分完成、阻塞、恢复、结束都同步本表和相应 Rxx.md；实际执行的命令、可公开决策摘要、文件增删与证据写入当日详细日志，问答原文/可见分析/正式回答写入当日 .clog。每轮结束生成可复制 Git title/description，不自动暂存、提交、推送或操作分支。

R01 验证针对可运行框架，不等同于首版功能或Linux安全验收；42项主验收保留未执行状态。
