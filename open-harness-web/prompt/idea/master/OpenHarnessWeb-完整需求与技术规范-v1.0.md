# OpenHarnessWeb 完整需求与技术细节规范 v1.0

> 编制日期：2026-11-30。状态：**完整需求及架构技术规范，供正式开发使用；上线前技术验证与实际实现仍未完成。本文件不是开发任务拆分计划。**
>
> 依据：《Requestment Check 261129 step2.md》及其先后 QA、《OpenHarnessWeb：九个 Codex Web 开源项目调查与可借鉴设计》，以用户**最后一次明确决定**为准。本稿固定了新决定：**从零开发、Node.js 后端、Vue 3 前端、统一接近 Codex 原生的 UI 风格**。
>
> 本文用【必须】表示首版硬性要求；【建议默认】表示在没有其他用户要求时的可修改实现参数；【技术验证门槛】表示**必须实测过关才可承诺上线**的安全或协议能力。任何技术验证失败均不得擅自牺牲安全边界。

> **最高优先级新增红线：开发、测试、部署和升级 OpenHarnessWeb 时，绝不能直接修改、覆盖、删除、逆向改造或破坏 OpenAI 官方 Codex CLI、App Server、其原生沙盒实现、登录凭据、官方配置和会话持久数据。** 必须通过官方公开支持的接口和受控配置集成；所有扩展与日志均由本平台独立实现。见第 8.7、9.4、15.7、17.6 节。

> **知识边界声明：** 本文使用 OpenAI/Codex 的公开官方文档、开源实现和生成协议。产品开发者与 AI 助手均不得假称掌握未公开的 OpenAI 内部私有协议或永久稳定的实现细节；对版本敏感的能力应优先实测当前固定基线，而非根据经验猜测。

## 0. 全项目不可违反的设计约束

以下规则在所有功能开发、插件、管理员操作、上线升级与 AI 编码任务中优先执行。

1. **官方程序完整性优先**：官方 `codex` 安装是**只读外部依赖**。不为适配 Web 对其 Rust/JS 源码、官方二进制、原生 App Server、沙盒策略代码进行私自 Patch；不得 Monkey-patch、注入动态库、Hook 官方内部未公开函数或替换系统调用入口。平台所需额外行为放在自有 Adapter、Worker 和 Gateway。
2. **官方持久数据归 Codex 自己管理**：不直接编辑、清空、重命名官方 `CODEX_HOME` 里的认证、rollout JSONL、索引、缓存、状态或内部数据库。登录、线程管理与配置变更只走经验证的官方接口或明确支持的配置层。备份可以只读、保密进行，不得以“修复异常”为由直接重写官方文件。
3. **不碰成员认证秘密**：OpenAI 密码、设备码结果、Access/Refresh Token 不进入 Web 数据库、事件日志、`log.md`、浏览器 localStorage、开发样本和 AI 调试记录。管理员仅通过原生 Codex 认证流程维护登录。
4. **没有用户授权就不改系统级安全参数**：不得自动全局关闭 AppArmor/SELinux/seccomp，也不得为了让 bwrap 工作而将宿主容器/系统切成无沙盒模式；必要的内核参数变更须有范围、理由、影响评估、管理员审批和可恢复配置。
5. **不得因版本升级破坏已有账号/会话**：Codex CLI/App Server 固定已验证版本；候选版本先隔离测试，原生旧登录态/线程数据严禁未经备份的破坏性迁移，失败阻断或回滚。
6. **浏览器永不拥有 Codex 原生控制权**：只调用自研授权业务 API；任何危险原生 RPC 默认禁止，新方法必须经过明确审计后才可加入后端 Allowlist。
7. **强制安全边界不可用提示词替代**：Linux UID、权限 Profile、bwrap/seccomp、强制路径视图与平台策略相互约束；不能仅以 cwd、`noexec`、Hooks 或 AGENTS.md 承诺隔离。
8. **工作区与官方状态分家**：用户文件只由平台自有 `workspace/` 等目录管理；平台生成的 `events/`、`log.md` 不能反向写入或覆盖 Codex 原生 Thread 日志。
9. **不损坏用户文件**：workspace 是用户长期网盘；自动压缩、版本升级、清理日志和旧会话不得无提示删除工作区内容。恢复/删除要明确区分平台回收站与原生不可逆 `thread/delete`。
10. **开发改动要可回退**：任何影响外部依赖、用户目录、权限策略、数据库迁移的变更先记录版本和备份，再在隔离测试 UID 上验证，最后逐步部署。

## 1. 项目定义与范围

### 1.1 定位

OpenHarnessWeb 是安装在家庭 Linux 中央电脑上的多用户 AI Harness Web 工作平台。云端模型推理仍由对应 Codex/ChatGPT 账号完成；中央电脑承担 App Server、执行环境、会话目录、文件处理、队列、日志、预览和权限控制。家庭成员只需普通电脑或手机浏览器，即可使用接近 Codex 原生体验的完整会话界面，并可并发运行多会话。

平台**不是**普通聊天机器人、远程 SSH 控制台、Codex 云 API 中转，也不向家庭成员暴露 Linux、SSH、UID、Codex/OpenAI 账号管理等概念。

### 1.2 本版纳入与排除

| 主题 | 首版结论 |
| --- | --- |
| 技术路线 | **自研**。后端 Node.js + TypeScript；前端 Vue 3 + TypeScript，统一 Codex 风格设计系统 |
| Harness | 仅实现 Codex CLI 的 **App Server 本地协议**；接口预留未来其他 Harness |
| 身份 | 平台 Web 用户默认一对一绑定独立 Linux UID；该 UID 运行一个自己的 Codex App Server，使用独立登录凭据 |
| 操作终端 | 只经 Web 发送消息、文件、审批及管理会话；Codex 在中央电脑执行 |
| 管理范围 | 会话全生命周期、文件网盘、Skills/Rules、原生/日志回显、可见任务队列、权限、配额、审计、预览 |
| 安全 | `workspace/` 是 Codex 不可信任务工具的硬边界；每会话 Worker 管理整个 `sessionN/`；禁止完全访问 |
| 任务执行 | 「安全编辑 / 受控执行」；后一模式首版采用 Codex 自带 Linux bwrap/seccomp 沙盒 |
| 不做 | Agents API、`codex --remote`、成员本地目录同步、前台 Codex 登录/注销/重绑、接管 CLI 旧会话、会话分叉、不同 Web 账号协作同一会话、普通成员任意 Shell/SSH、Docker/Podman/VM 作为首版强制任务执行底座 |

### 1.3 使用角色

- **平台初始化维护者**：安装系统、配置最小特权服务、设置 App Server `clientInfo.name`、创建首个管理员。
- **平台管理员**：后台创建/停用 Web 用户和 Linux 绑定，维护 Codex 登录，设置权限/配额，处理异常和安全事件，**获授权查看所有成员的完整聊天内容及审计信息**。
- **普通成员**：仅登录 Web，使用授权的模型、工作区、会话、文件和执行模式；对后台 Linux 身份及 Codex 登录维护无感知。成员不共享彼此会话。

角色是可配置 RBAC/能力策略，而非写死「老人模式」。有管理员权限的人也不得通过日常任务让 Codex 以 root 执行。

## 2. 固定技术选型与交付形式

| 层 | 选定方案 | 理由及约束 |
| --- | --- | --- |
| 后端 | 当前稳定 LTS Node.js + TypeScript，**Fastify** HTTP/API；强制 Schema 校验 | 高并发 I/O、可类型化 API，和 Unix Socket/子进程管理适配 |
| 前端 | **Vue 3 + TypeScript + Vite** 的 SPA | 保留移动端及桌面应用体验，无首版 SSR 依赖；不选 Vue 2 |
| 状态/路由 | Pinia + Vue Router；持久状态只存非敏感偏好 | 会话业务状态以服务端为准，不靠浏览器 localStorage 保存权限或密钥 |
| UI 基座 | **PrimeVue（组件层）+ Tailwind CSS（布局/设计 token）**，统一自建 Codex 风格 Theme | 保证复杂表格、树、弹窗、菜单和可访问性；不同时混入多套完整 UI 库。只参考 Codex 的交互语言，不复制其受版权保护的商标/资源 |
| 专业控件 | `@tanstack/vue-virtual`、Monaco/CodeMirror（二选一按性能评估）、Diff 编辑器、PDF.js、按需 Office 只读预览模块 | 长会话、文本编辑、Diff 与各类文件预览；加载时懒引入 |
| 实时 | 后端 **WebSocket** 主通道 + 按游标 HTTP 事件补传；按需 SSE 只读兼容 | 审批/队列/任务状态一致性；所有权限由服务器判断 |
| 持久数据 | 单机 **SQLite WAL** 存身份、会话、索引、任务、审批、审计；大事件/文件按会话存文件，配合事务化指针 | 家庭单机运维简单；保证 DB 与会话文件一致性及恢复 |
| 控制协议 | 与安装 Codex 匹配的 **App Server stdio JSONL/JSON-RPC**，官方 Schema 生成 TS 类型 | 禁止浏览器直通原生 RPC；不以 Agents API 代替本地 Codex |
| 权限执行 | root 最小 Broker + 非 root Web Gateway + 每 UID App Server + 每会话可信 Worker + Codex 原生沙盒 + systemd/cgroup | Web 不汇总所有 HOME ACL；管理权与不可信任务执行权分离 |
| 部署 | Linux + systemd 本机服务；Caddy/Nginx 可作 HTTPS 反向代理 | 首版不依赖 Docker；适配中央电脑 CLI 场景 |

如某组件在实施时许可证/维护状态发生重大变化，可用功能等价的同技术栈组件替代，但不得推翻 Node.js/Vue 3、自研与统一主题的决定。

## 3. 信息模型和身份边界

### 3.1 业务实体

1. `webUserId`：公开给前端的内部不可预测 ID；包含用户名、密码哈希、角色/策略和启停状态。
2. `osBindingId`：管理员管理的 Web 用户→Linux `uid/gid` 映射，不暴露给普通前端。默认一个 Web 用户绑定一个 Linux UID；禁止多人默默共用同一 UID。
3. `codexAccountState`：每 UID 的原生 Codex 登录状态/有效性，由原生 Codex 管理凭据，平台数据库不存明文 Token 或 OpenAI 密码。
4. `webSessionId`：不可预测主键；`session{N}` 是同一 UID 的直观递增目录序号，**绝非原生 `threadId`**；另存 `codexThreadId`、`harnessType=codex`、执行配置、组、置顶、归档状态。
5. `turnId`、`taskId`、`eventSeq`、`approvalId`、`fileId`：分别用于轮次、队列、增量回放、审批幂等、文件授权；均强制绑定归属会话和用户。
6. `folder/groupId`：会话列表分组元数据，不等于可进入服务器任意文件夹的权限。

### 3.2 Web 登录

- 【必须】标准 Web 登录/退出、Cookie 会话，使用 HttpOnly、Secure、SameSite、CSRF 防护、登录速率限制、密码安全哈希、管理员账户强化认证建议；不把 Codex 登录态交给浏览器。
- 登录成功只看到该成员的会话和能力；Web 登录失败就是失败，**不设计「登录到一半取消」业务流程**。
- 管理员可绑定已有 UID 或由受限 Broker 安全创建新 UID、初始化 `HOME/CODEX_HOME`、配置和 `/home/{linux用户}/codex/`。
- Linux UID 的真实身份不能由请求方自行传入覆盖；每个 API 请求须从 Web 身份、会话归属、能力策略反查授权执行身份。

### 3.3 管理员专属 Codex 认证

- 【必须】管理员后台对指定 UID 优先调用 App Server `account/login/start` 的 `chatgptDeviceCode` 方式，管理员在 OpenAI 官方验证页面引导本人完成授权；通过原生完成通知/账户状态判断成功。其他受支持的官方登录方式仅作故障兜底，具体兼容性实测。
- 不在前台提供连接 Codex 账号、OpenAI 验证码、主动注销、用户重绑、用户重登录入口；**重绑、失效恢复统一由管理员维护**。不能要求成员向平台提交 OpenAI 明文密码。
- 家庭自用**使用已登录的本地 Codex CLI/App Server 不需要另行申请 OpenAI API Key、API 项目注册或 Agents API 权限**；仍须遵守账号授权、网络和官方服务条件。企业/商业化另行审视。
- `clientInfo.name` 在初始化页面由管理员填写，整个安装全局统一。**首个 OpenAI/Codex 账号成功登录后锁定**；后续仅管理员在后台完成两次明确解锁确认后修改，写入审计；标识不冒充官方客户端，也不包含 UID/邮箱/验证码。版本用 `clientInfo.version` 单独更新。

### 3.4 前台与后台独立域名【2026-11-30 用户新增】

成员前台与管理员后台必须作为**两个独立 Web 应用/构建入口、两个域名**运行：前台使用 `apps/web/`，后台使用 `apps/admin/`。可共享自研组件/业务服务，不将后台仅做成成员站点内的 `/admin` 路由。具体域名由部署配置指定，不在源码固定真实域名。

- 成员域名不承载后台页面或管理 API 入口；部署代理和 Gateway 按站点限定公开范围。后台每个操作仍需服务端管理员身份/能力检查，域名不构成授权。
- 前后台分别限定 Web 会话 Cookie 和 Origin/CSRF 检查，前台登录不自动取得后台身份；不靠父域共享 Cookie、通配 CORS 或客户端自报角色跨越边界。
- R02开始拆分独立后台入口、登录与最小管理员初始化，R11/R13接管理服务，R42/R43完善完整控制台；最终双域名 HTTPS 部署在R46复验。
- R01已有同站管理页只属历史框架预览，须在R02迁出；既有PASS不证明新增双域名要求已实现。

变更来源与影响见[独立域名变更记录](../../routemap/change-requests/20261130-前后台独立域名与后台开发安排.md)。

## 4. 首版功能需求：聊天与会话

### 4.1 会话全生命周期【全部首版】

- 创建、打开、恢复、历史列表、搜索、按组筛选/分组管理；重命名、**删除**、置顶、取消置顶、归档、取消归档。
- 每条会话显示标题、最近更新时间、当前执行模式、模型、运行态、活动任务/审批、未读状态；仅当前用户会话可操作。
- 创建会话时由平台分配新的 `session{N}`（该 UID 下递增，不复用现有编号），创建目录/持久记录，再调用 `thread/start` 并持久关联真实 threadId；失败可恢复或按事务回滚。
- 归档是会话列表/原生 Thread 状态的有序同步；删除应先中断/结算任务，再进入**可恢复的软删除/隔离回收站【建议默认：30 天】**。超期物理删除仅由后台明确清理任务执行；安全销毁前再次确认归属，避免误删另一个会话。删除后普通用户不可继续读/操作，不对其他会话产生影响。
- 历史消息、任务状态和原生 Thread 数据应可重建；不接管原生 CLI 旧线程，不做会话 Fork，不允许不同 Web 用户共享一个会话控制权。
- 同一 Web 用户可在多设备/多标签同时查看；并行操作必须会话锁、版本号/幂等解决冲突，不出现交叉审批或交叉消息。

### 4.2 模型与强度

- 调用当前 UID App Server 的 `model/list`（或同版本等效官方能力）动态列举模型；按模型可用的 `reasoningEffort` 动态构建选项，结合管理员模型策略过滤。
- 每个会话保存当前/默认模型、强度和权限模式。改选时前端提供清晰的生效时点（下一 turn 或 API 实际支持的时点），失败返回原生原因与用户可理解提示。
- **不能**把 `model/list` 返回视为账号一定有调用配额或模型一定能成功运行；实际 turn 失败需要提示并交给管理员处理异常。

### 4.3 消息、工具、审批与任务

- 发送文字、文件、文件夹/ZIP 关联附件（消息只提交 `sessionId + fileId[]`）；显示用户原话、Markdown 富文本、代码块、图片/文件卡片；消息历史按页加载。
- 可见的 **Codex 推理摘要**、计划及更新、工具调用、参数摘要、运行态、命令 stdout/stderr/退出码、Diff、文件修改、错误/超时/取消/完成、用量（若 API 提供）。**不承诺导出模型不可公开的完整内部思维链**。
- 执行中追加消息时显式区分「立即调整当前任务（steer，若该版本支持）」与「排队作为下一轮消息」。`turn/interrupt` 须支持中断；没有对应 App Server 功能时以队列语义处理且准确告知用户。
- 【必须】首版可见「**任务队列**」界面：展示当前用户的排队/运行/等待审批/完成/失败/取消、顺序、进度与超时，允许执行被授予的取消/中断和重试；管理员可查看全部队列、资源和错误。
- 审批卡展示操作、命令/目标、cwd、风险类型、理由、所属会话和即将批准的权限范围。支持同意一次、拒绝、取消请求；仅当官方接口和管理员策略允许时提供「本会话允许」。审批超时默认拒绝，两个标签页对同一审批只能有一个有效结果。
- 浏览器绝不直接发送 App Server 原生审批 RPC；业务服务按 Web 身份、任务、审批 nonce、会话、权限天花板和危险参数重新验证，**永不因用户点同意而允许跳出 workspace、打开完全访问或突破管理员封禁**。

### 4.4 实时回显两个独立界面

- 回显区域左上角提供**两个精确命名**的手动切换项：**「原生回显」/「日志回显」**，默认「原生回显」。
- 原生回显视图由 Codex App Server 原生增量事件渲染结构化消息/工具/审批/计划，不在其内部偷偷将 `log.md` 当自动数据兜底。
- 日志回显视图**独立**以 `sessionN/log.md` 的已生成文本和追加增量渲染；像 `tail -f`，支持搜索/复制/跳转与连接状态。切换只影响显示模式，不改变对话任务。
- 两个视图必须绑定同一 `webSessionId`，切换/并发/断线/补传不得串会话或重复。由于 `log.md` 通常由同源事件生成，原生事件采集彻底停止时，日志也不一定继续增长；UI 必须诚实显示这种情况。

## 5. 会话磁盘结构与文件可见性

### 5.1 固定路径

```text
/usr/local/OpenHarnessWeb/                 # 平台程序、配置、服务组件
├── lib/                                  # 平台必需的运行库
└── config/                               # 管理员受控全局模板/安全策略

/tmp/OpenHarnessWeb/                       # 平台临时空间，按服务/UID/会话再隔离

/home/{linux用户}/codex/                   # 该 UID 的会话根目录
├── AGENTS.md 或管理员受控指导文件         # 每 UID 的行为指导，不由普通 Web 成员改写
├── session1/
│   ├── workspace/                        # 唯一授权的 Codex 任务工作区 + 用户网盘
│   ├── inbox/                            # 上传暂存，完成校验后才允许后续使用
│   ├── rules/                            # 会话规则文件、状态与版本
│   ├── skills/                           # 会话技能文件、状态与版本（复数）
│   ├── shared/                           # Codex 回答附件与按需交付文件（可多层）
│   ├── events/                           # 结构化原始事件及事件段
│   ├── log.md                            # 富文本 Markdown 日志
│   ├── meta.json                         # 会话和原生 Thread 映射索引
│   ├── state/                             # 断点、队列/恢复状态快照
│   ├── artifacts/                         # 平台管理的内部产物
│   ├── changes/                           # 变更和 Diff 记录
│   ├── commands/                          # 命令元数据与输出
│   ├── images/                            # 归类图片
│   ├── audio/                             # 归类音频
│   ├── videos/                            # 归类视频
│   └── documents/                         # 归类文档/表格
└── session2/                              # 完全独立会话，目录项相同
```

以上按需物理初始化；目录名称不可随意改回已弃用方案。**没有 `mydir/`，没有 `outbox/`、`custom/`，没有单数 `skill/` 或误拼的 `sills/`。**

### 5.2 精确授权矩阵

| 区域 | 当前会话可信 Worker | 当前会话 Codex 不可信工具 | 当前 Web 成员通过文件 API | 管理员后台 |
| --- | --- | --- | --- | --- |
| `workspace/` | 读写、校验、提交 | **按模式受限读写；受控执行可在沙盒测试** | **网盘式增删改查、在线编辑、直接下载** | 审计、受控维护 |
| `inbox/` | 上传临时读写/转存 | **不直接可见** | 上传流程状态；不可随意浏览内部实现文件 | 异常诊断 |
| `rules/`、`skills/` | 受控上传/分类/版本/启停 | **不直接可见为任意指令或脚本目录**；按适配器机制受控供给 | Web 管理规则/技能的业务视图，非任意目录访问 | 设审核上限、禁用 |
| `shared/` | 交付写入、受控读取 | **不直接可写或遍历** | **查看、预览、下载；不在线编辑** | 审计、清理 |
| `events/`、`log.md` | 记录、恢复、轮转 | **不可读写** | 消息/日志 API 只读视图 | 查阅和审计 |
| `meta.json`、`state/`、各内部分类目录 | 受控读写 | **不可直接读写** | 仅以专用业务数据/附件接口访问 | 运维审计 |
| Codex `HOME/CODEX_HOME`/认证凭据 | 会话 Worker 没有直接理由访问 Token | **不可读写** | 不可访问 | 原生 Codex 登录维护（不向普通页面暴露 Token） |
| 其他 `sessionM`、其他 UID HOME | **必须拒绝** | **必须拒绝** | **必须拒绝** | 管理员审计走专门后台 |

注意：上表是**目标强制边界**，不是说单靠 Linux UID 或普通文件路径判断就已实现。执行隔离达到此表是首版发布前的技术验证门槛。

### 5.3 `workspace/` 作为用户网盘

- 用户通过 Web 管理当前会话 `workspace/`：列目录、新建文件/目录、拖放与原生文件夹上传、搜索、查看、在线编辑文本/代码、移动、重命名、删除、直接下载文件和目录打包；按策略支持大文件分块与续传。
- 文本在线编辑提供冲突检查（文件版本/ETag）、编码提示、保存确认。编辑时如 Codex 同时写同一文件，显示冲突并要求刷新/明确选择，不能静默覆盖。
- Codex 按用户指令在 workspace 内指定子目录产出或修改文件；路径必须相对当前 workspace 且经服务端解析验证，不接受跨会话任意绝对路径。
- 用户网盘内容**不因会话长期闲置而自动过期删除**。配额不足时明确提示，由用户或管理员执行清理。

### 5.4 `shared/` 只用于对话交付

- 用户在提示词中要求 Codex 提供某个生成、查找或下载的成果，或者 Codex 回答引用文件时，**可信 Worker**将文件复制/移动/归档到 `shared/{合适多层路径}/文件名`，建立 `fileId` 与消息引用关系。
- `workspace/` 已有文件如果用户只是想自己从网盘下载，**直接下载，无须经过 shared**；只有需要「作为消息交付附件」时才复制到 shared。
- 普通成员可以点击聊天附件查看/预览/下载 `shared/` 内容，却不能通过 Web 在线修改、任意上传到 shared 或把 shared 当工作区。
- 对从联网下载、不明文件或工具生成的产物，Worker 验证归属、类型/大小与真实路径；不能让 Codex 原文里任意绝对路径自动变成可点击下载文件。

## 6. 文件上传、处理、预览与规则技能

### 6.1 上传与文件 ID

1. Web 可选单文件、多文件、浏览器原生目录上传、拖放、ZIP。所有请求必须带有效会话，Web 服务按登录身份重新关联，不信任客户端传来的 UID 或服务器绝对路径。
2. 上传先经 Gateway 流式转给会话 Worker，落到 `inbox/` 隔离临时文件；期间检查权限/配额/长度/扩展名/ MIME、文件数量与深度、可能的恶意结构；收完校验大小和 SHA-256 后以原子操作提交有效状态。
3. 创建不可猜测 `fileId` 并绑定 `webUserId + webSessionId + 类型 + 哈希 + 状态 + 原位置`；上传成功并不等于文件立即成为任务内容，更不等于启用 Rule/Skill。
4. 在消息中提交 `sessionId + fileId[]`；**后台**按文件类型和 Codex 接口能力进行输入适配：可将合法文件安置在 `workspace/` 任务输入目录并提供安全上下文，或通过官方支持的附件类型传入，**不再向用户生成让其复制的文件路径提示词**。
5. 上传文件始终去除可执行权限及危险元数据。文件未完成、已撤销、跨会话、超限、路径变更时，发送消息应拒绝或要求重新上传，不可静默关联到其他文件。

### 6.2 ZIP 与文件夹安全

- ZIP 不提供在线包内列表/预览；可由用户明确要求 Worker 安全解压进当前 `workspace/`。
- 处理拒绝绝对路径、`..`、NUL、异常编码/名称、设备文件、特殊条目、符号/硬链接跨界、解压缩炸弹、文件数/深度/总大小/压缩比超限，避免重复名称覆盖与原子替换竞态。
- 先在 `inbox/` 专用安全暂存目录完成检查与解包，按目标 workspace 的路径 FD 级别校验/创建后提交；所有导入文件不得直接获得执行权限。
- 浏览器原生文件夹上传也执行逐项路径/深度/文件数/总大小验证；重复目标采用明确覆盖/跳过/重命名策略，按权限校验。

### 6.3 在线预览矩阵【首版】

| 类型 | Web 行为 |
| --- | --- |
| TXT/MD/JSON/YAML/CSV/日志及程序源码 | 高亮、行号、只读预览；`workspace` 中符合策略的文本/代码可编辑 |
| 常见位图 PNG/JPEG/WebP/GIF | 图片预览；控制分辨率/超大图内存 |
| PDF | 分页在线预览、按需渲染（可用 PDF.js） |
| DOC/DOCX、PPT/PPTX、XLS/XLSX | **必须可预览**；允许后端可信转换为安全只读表示，但**不要求为成员提供单独的转换工具** |
| HTML、SVG | **只提供经转义、文本化的源码查看**；绝不渲染为活页面，也不提供隔离 iframe 预览 |
| ZIP | 文件信息/下载，不提供压缩包内容在线浏览；可走受控解压 |
| 音频/视频 | 浏览器支持且经鉴权时流式播放/下载；不承诺所有编码格式自动转码 |
| 二进制、未知或高风险文件 | 仅安全元数据/下载；`Content-Disposition: attachment`，`nosniff` |

预览必须走同一套鉴权与文件安全门槛；Office 转换进程独立受资源/网络限制，转换缓存同样只对原会话可见。防止 XSS、SVG/HTML 脚本、PDF/Office 漏洞及跨域缓存泄露。

### 6.4 Rules / Skills / AGENTS.md / MCP

- 规则文件位于 `sessionN/rules/`，技能文件位于 `sessionN/skills/`。支持 Web 上传、查看、管理、启用/禁用、版本信息；**提交≠生效**。结合用户提示词意图决定请求启用哪项规则/技能，还必须通过管理员策略和可信 Worker 审核。运行中修改只承诺在实际 Codex 生效点之后应用。
- `skills/` 是平台会话存储位置，不等于 Codex 原生技能扫描目录；受控适配器负责按照**部署版本**识别、注册/注入，不让成员上传的脚本自动获得更高权限。
- 全局管理员行为指导模板保存在 `/usr/local/OpenHarnessWeb/config/`；每 UID 个性化指导位于 `/home/{linux用户}/codex/` 管理员受控位置。根据 Codex 版本验证 `AGENTS.md` 等指导文件实际发现和优先级，**管理员规则不能因用户提示词或用户 Rule 而丧失强制作用**。
- `AGENTS.md` 和提示词仅是行为指导，不能代替 OS 强制安全策略。普通成员不具备注册任意 MCP 执行器、增加外网/系统文件访问、修改 App Server 配置或设置 Hooks 让工具越界的权限。首版自定义 MCP **默认禁用**；后续可信 MCP 也要单独验证其进程隔离。

## 7. 进程拓扑、IPC 与特权职责

```mermaid
flowchart TB
    B["成员浏览器：前台域名 / Vue 3 工作台"] -->|HTTPS / WebSocket| G["Node.js Web Gateway：非 root"]
    A["管理员浏览器：独立后台域名 / Vue 3 管理程序"] -->|"HTTPS / 管理员鉴权"| G
    G -->|"鉴权业务 RPC / 文件流"| W["会话 Worker：每 session 独立"]
    G -->|"受限管理 IPC"| R["root Broker：仅后台白名单"]
    R -->|"固定 UID/GID / 生命周期"| U["每 Linux UID 一个 Codex App Server"]
    W -->|"会话绑定、任务控制"| U
    U -->|"Codex 原生 bwrap/seccomp"| S["workspace 内任务工具"]
```

图示是**逻辑关系**：同一 UID 多个 Worker 可能需要受 Broker 管理的 session 专属 Mount Namespace/额外强制限制，不能仅靠进程名称决定安全；从 App Server 派生的每次任务工具须经过权限验证。

| 组件 | 运行权限 | 必须职责 | 明确禁止 |
| --- | --- | --- | --- |
| Web Gateway/API | 专用 `openhw-web` 非 root UID，**无成员 HOME ACL** | 登录/RBAC、业务 API、限流、WS、流式文件中转、UI 静态资源 | 直接读全部 HOME、直接管理 UID/root Shell、转发任意 App Server RPC |
| Root Broker | root 独立 systemd service，只有受控 Unix Socket | 通过白名单创建/绑定 UID、初始化权限、设置 cgroup、启动/停用 UID 服务与隔离 Worker、管理受限策略 | 执行任意来自 Web 的命令字符串；允许任务以 root 运行；把管理员 Web HTTP 服务长期置于 root |
| UID Supervisor / App Server | 固定家庭成员 UID，独立 `HOME/CODEX_HOME` | 一个 App Server 进程/UID、Codex 账号状态、官方 JSON-RPC 协议、线程恢复 | 跨 UID 凭据复用；凭浏览器自报的 UID 选进程；启动不受管控工具 |
| 会话 Worker | 可信服务；原则按 UID 启动且加**会话级强制隔离** | 只管理该 `sessionN/` 的上传、下载、事件/日志、交付、文件操作、队列同步 | 访问别的 `sessionM/`、把整个 sessionN 暴露给 Codex 工具、接受路径直接作为授权依据 |
| Codex 任务工具 | Codex 自带 Linux Sandbox，**cwd 是 `workspace/`** | 按执行模式安全读写当前 workspace，受控执行时做编译/测试/必要工具执行 | 读其他会话、认证文件、`shared`/`state`/`inbox`、任意网络/特权 Socket、完全访问 |

Gateway 与各服务使用受权限控制的 Unix Socket/FD 流，**每条请求**绑定不可伪造的内部 actor、session、operation、有效期及审计标识；不能把客户端 JSON 中的 `uid`/`owner` 原样信任传入 Worker。Broker 用强类型动作枚举而非 shell 命令字符串，限制执行文件路径/参数、调用源与目标 UID，记录所有特权操作。

**核心安全不变量：** `App Server` 必须有能力管理该 UID 的 Codex 凭据，却**不能因此默认授权它所发起的任意不可信工具读取这些凭据**；即使 `Worker` 与其他 Worker 共享 Linux UID，也不能把 UID 当成会话间强隔离依据。需使用原生权限配置和真正生效的进程沙盒/命名空间，发布前逐条负向证明。

## 8. 强制权限边界与威胁模型

### 8.1 要防范的行为

1. 成员通过提示词、文件、规则、Skill 引导 Codex 读取其他会话、认证信息、系统目录或修改受保护文件。
2. 一个会话的恶意项目文件通过 shell、解释器、测试脚本、编译链、MCP 或工具参数执行，从沙盒内向外访问。
3. 同 UID 并发会话通过共同 `HOME`、临时目录、共享 Socket、进程继承的 FD、重放文件 ID 或内存事件路由串用资源。
4. Web 被攻破后访问所有成员 HOME；普通成员借 API 参数提升为管理员、root、另一个 UID 或另一个会话。
5. 通过 symlink/hardlink、`..`、竞态替换、路径编码、ZIP、Office 渲染或 HTML/SVG 注入越过文件边界。
6. 任务无限消耗 CPU、内存、进程数、磁盘或网络，使中央电脑和其他家庭成员不可用。

### 8.2 安全分层规则

| 层级 | 约束 | 说明 |
| --- | --- | --- |
| Web RBAC/策略 | 角色、会话属主、功能、模型、审批上限、配额 | UI 隐藏按钮不是限制；所有后端 API 重验 |
| Linux UID | 不同家庭成员使用各自真实 UID/GID、`HOME/CODEX_HOME` | 负责不同成员的文件与账号分离；**无法自行隔离同 UID 的不同 session** |
| Codex Permission Profiles / 管理配置 | 最小读/写集、禁止完全访问、禁止越权网络、限制批准边界 | 对工具行为限制，是重要但仍须实测的机制 |
| 原生 Codex Linux sandbox | Codex 自带 bubblewrap Namespace/seccomp，限定工作区 | **S09 固定首版选择**；无任务外 Docker/VM 需求 |
| systemd / cgroup / Namespace | 固定 UID、无 capabilities/提权、资源配额、限制不可信 Socket/设备和敏感目录视图 | 负责系统层外部约束；**ReadWritePaths 不等于禁止读取** |
| 受控 Worker/文件 API | 不暴露原始绝对路径；FD 级安全寻址；原子上传/交付 | 阻止通过 Web 文件功能跨会话或任意 HOME 访问 |
| 管理员行为指导 / Hooks | 遵循工作区/执行模式、辅助检测审计 | **辅助层**；任何 Hook/AGENTS.md 不应被当成唯一强制隔离 |

### 8.3 原生 Codex 权限策略的拟定基线

官方 [Permission Profiles](https://learn.chatgpt.com/docs/permissions) 已给出 `:root` 显式拒绝、`:minimal` 只读及按工作区授予权限的规则写法；实际字段可因版本变化，应**由当前 Codex 生成 Schema/官方示例校验**后再配置。参考意图如下，**不是宣称已通过的最终配置**：

```toml
default_permissions = "workspace-only"

[permissions.workspace-only]
extends = ":workspace"

[permissions.workspace-only.filesystem]
":root" = "deny"       # 默认拒绝其他文件系统区域
":minimal" = "read"    # Codex 运行必需的最小基础读取
":tmpdir" = "deny"
":slash_tmp" = "deny"
```

- 通过 **Codex 当前 thread 的真实 workspace 根路径**受控开放读写，绝不把 `sessionN/`、整个 HOME 或系统根目录设为可写 root。
- **特别禁止默认宽读：** 官方 App Server 文档明确指出 `sandboxPolicy.type="workspaceWrite"` 的 `readOnlyAccess` **默认是 `fullAccess`**；`readOnly.access` 也默认 `fullAccess`。任何调用必须显式构造 `type="restricted"` 的读取策略或经实测等效的 Permission Profile，并核对仅含必需系统路径，**不可因只配置 writableRoots 就断言其他会话不能被读**。[官方依据](https://learn.chatgpt.com/docs/app-server)
- 使用官方 `requirements.toml` / 管理约束（按版本支持）禁止 `danger-full-access`、超范围 workspace 和可由普通用户覆盖的自定义策略。请求体的 sandbox/approval 参数与 UI 选项必须双重过滤。
- `:minimal` 的实际可见范围、权限 Profile 对各种工具/MCP/内置读文件接口的适用性都需要负向测试；如仍能读凭据或另一个 session，**该方案没有达标**，不能上线。
- 编译器、解释器、包管理器等必要系统工具可从可信系统路径执行，必要库和系统只读文件可读取，但不能因此暴露 `/home/其他人/`、Codex 认证文件或任意敏感 Socket。外部网络以管理员白名单/默认拒绝控制，必要服务访问逐项允许。
- 官方文档也提醒：配置的某些 MCP Server 进程可能在任务沙盒之外启动。因此首版禁止成员自设任意 MCP；平台自带可信 MCP 需独立受限并纳入同一边界测试。

### 8.4 「安全编辑」与「受控执行」【首版两个模式】

| 场景 | 安全编辑 | 受控执行 |
| --- | --- | --- |
| 读取/分析/修改当前 workspace 文本、代码、资料 | 允许 | 允许 |
| 新建、修改、删除 workspace 文件 | 允许，受配额约束 | 允许，受配额约束 |
| **直接运行** workspace 内可执行文件 | **禁止** | **允许，但必须在 Codex 原生沙盒内** |
| **通过 Bash/Python/Node 等解释执行** workspace 内脚本或代码 | **禁止** | **允许，但必须在 Codex 原生沙盒内** |
| 项目编译、单测、构建、调试 | 只允许不解释执行用户工作区代码的可证安全处理；常规项目测试应切至受控执行 | 允许；必要可信系统编译器/解释器应能正常工作 |
| 工作区外读取、认证文件、其他 session、管理员禁用的网络/程序 | 禁止 | **同样禁止** |
| `danger-full-access` / 关沙盒 / root | 禁止 | **禁止** |

**安全编辑不是「挂一个 noexec 就算禁止执行」。** `noexec` 不能阻止 `python workspace/a.py`、`bash workspace/a.sh`、`node -e`、`source`、`dlopen` 等间接解释执行。首版应为安全编辑采用**不会调用任意 shell/解释器的可信受限文件编辑工具集**；可执行的系统辅助程序必须经固定命令/参数白名单并证明不会把 workspace 内容当脚本执行。如果 Codex 当前版本无法可靠地将该模式的所有执行路径限定为可信编辑工具，**安全编辑模式不得放开任务执行，显示不支持/环境不合格**。不能声称靠提示词或 PreToolUse Hook 就解决这个问题。

**受控执行**通过 Codex 原生 sandbox 运行项目测试/编译/执行，可运行完成合法任务必需的系统工具；不额外强制使用 Docker/Podman/VM，也不要求先复制项目到一次性测试容器。未来如专项测试发现原生沙盒不能达到边界要求，必须先报告设计阻塞，之后再由用户决定是否修改既定 S09 路线，**绝不静默降级到完全访问**。

### 8.5 Same-UID 会话隔离的核心技术难点【技术验证门槛】

**务必保留这个约束张力：**「每 Linux UID 一个共享 App Server」和「每会话完全强制隔离」并非配置一个 cwd 就自动兼容。App Server 自己持有该 UID 凭据，并且该 UID 在常规 Linux DAC 下可能读同 UID 其他 session；不同 threadId 不构成 OS 安全边界。

首版设计采取以下组合并逐项验证：

1. 任务工具进程只看到当前会话 `workspace/`、明确许可的系统可执行文件/库以及各自临时目录；当前 `sessionN` 的 `inbox/rules/skills/shared/log/events/state` 不应对不可信工具可见。
2. 平台对每个 `turn/start` 强制带入当前会话真实工作目录和权限 Profile，并在启动/审批/工具调用三个时点校验；阻止任何原生 RPC 改到另一个工作区、增加可写根或使 sandbox 失效。
3. 会话 Worker 自身应在专属受限文件系统视图中运行，或用同等可证明的 OS 强制访问策略隔离；**仅应用内 `path.startsWith` 或 `realpath` 不够**。
4. 对于共享 App Server **不经过 bwrap 的宿主直接文件访问**（如某些 Patch、附加文件、MCP、文件读取、审批等）建立接口/工具级审计清单。若官方 Profile 无法对其中某条路径限权，则必须由平台禁用该能力或可信 Worker 代理；若连禁用/代理都不可行，该能力不得发布。
5. 使用多进程/UID/Namespace 的实际运行矩阵，在任务进程中尝试读取另一 session、用户 HOME、Token、任意设备/Socket、`/tmp` 其他会话文件，以及在审批后重复测试，全部拒绝方可视为达标。

**明确不成立的简化方案：**同 UID 目录 chmod、默认 `workspace-write`、仅 `cwd`、仅 systemd `ReadWritePaths`、只隐藏 Web「完全访问」按钮、或仅 AGENTS.md/Hook。任一方案都不能单独证明跨会话**读取**安全。

### 8.6 Linux 服务/Namespace 基线

- 每个长期服务固定独立 `User=/Group=`（root Broker 是唯一例外），典型安全项 `NoNewPrivileges=yes`、`CapabilityBoundingSet=`、`ProtectSystem=strict`、`PrivateDevices=yes`、`RestrictSUIDSGID=yes`、`MemoryMax=`、`TasksMax=`、`CPUQuota=`；根据内层 bwrap 兼容矩阵选用 Namespace/系统调用限制，不能生搬硬套所有参数。
- 临时目录 `/tmp/OpenHarnessWeb/` 按 UID+session 形成不可互相访问的空间，`XDG_RUNTIME_DIR`/Unix Socket 均由服务权限控制；敏感宿主 `/run/docker.sock`、systemd、SSH-agent、root Broker Socket **不得挂入任务沙盒**。
- Web 网关没有 `HOME` 集合 ACL。Broker 只管理被登记 UID（必要时阻断不符合账户规范的系统账号）、安全创建目录与权限，不让普通用户给 Codex 设置 `--dangerously-bypass-approvals-and-sandbox` 等等价策略。
- 浏览器通过 HTTPS 提供 Cookie/内容，所有预览/下载地址鉴权、短时签名/一次性可撤销可选；不信任 Origin/CORS 单独作为安全策略。

### 8.7 开发过程中必须保护 OpenAI/Codex 官方组件【强制条款】

**原则：OpenHarnessWeb 是 Codex 的外部客户端和安全宿主，不是 Codex 官方产品的补丁包、内部状态编辑器或替代执行器。** 任何为了 Web 易用性而改动官方程序内部的方案，原则上不予接受。

| 官方组件或数据 | 允许的集成方式 | **开发阶段明确禁止** | 需要验证/备份 |
| --- | --- | --- | --- |
| `codex` CLI 可执行程序 | 由管理员安装并锁定具体官方版本，调用官方子命令 | 覆盖原有系统 Codex、修改发行包/源码后二次伪装成官方版、私自打补丁、通过 `npm update -g` 自动追随最新版 | 版本、绝对路径、二进制 SHA-256、可信下载来源 |
| `codex app-server` | 作为该 UID 的受管子进程，通过官方 stdio JSON-RPC 请求/通知对接 | 插入未文档化的请求、直接修改内存/内部对象、混用两个版本生成的协议类型、把原生 stdio 暴露给浏览器 | `initialize` 能力、对应版本的官方生成 Schema、回归样本 |
| Codex 原生 bwrap/seccomp | 在官方受支持的权限配置内工作；外部 systemd 只补充限制 | 替换/关停官方沙盒、设置 `externalSandbox` 绕过、`dangerFullAccess`、让任务工具继承 root/特权 FD | 内外隔离兼容、文件读取负向测试、必要系统工具运行 |
| `CODEX_HOME` 下官方认证数据 | 官方 `account/login/start`、`account/read` 和管理员授权的官方登录/维护接口 | 读取复制 Token 到 Web、直接编辑/删除 `auth.json` 或原生密钥仓库、共享不同 UID 登录凭据、将凭据挂入 workspace | 认证状态可恢复；备份加密且不混入审计/日志 |
| 原生 `config.toml`、管理约束与策略 | 对管理员控制的配置使用官方支持的键、层级及受控写入流程；先验证有效配置 | 破坏用户个人无关配置、盲改不认识的键、允许用户覆盖管理员强制限制、强行让 Codex 读取不可信 MCP | 变更前安全备份、配置 diff、有效权限检查 |
| 官方 Thread/Rollout JSONL、索引、归档数据 | 使用 `thread/*` API 创建、恢复、命名、归档、取消归档等 | 直接追加/裁剪/覆盖原生 JSONL 来伪造对话、将平台 `log.md` 冒充原生 Thread、用定时清理器擦除原生数据 | 线程 ID 映射、导入/删除边界、备份与恢复演练 |
| Codex 自身的 Skills、Hooks、插件或 MCP | 只在官方允许的作用域和接口中进行管理员批准的扩展 | 把用户上传的 Skill 复制到官方全局目录并自动激活、注入恶意 Hook、以自定义 MCP 绕过 Sandbox | 作用域、加载顺序、权限与退场清理 |
| OpenAI 模型和身份服务 | 经用户自己的原生 Codex 登录态发起官方支持的请求 | 请求劫持、Token 复用、修改官方域名/校验逻辑、为规避授权改写协议、伪造官方身份 | 登录/服务可达性、错误分类、隐私与配额 |

**目录所有权须落实：**

- `/usr/local/OpenHarnessWeb/` 只放我们自己的程序及受控安装的外部依赖，分目录标记 `vendor/codex` 与 `app` 的边界；如实际安装路径另选，仍要保留这一逻辑隔离。
- `/home/{linux用户}/codex/sessionN/` 属于**我们的平台业务数据**；原生 Codex 默认 `CODEX_HOME`（常见为 `~/.codex/`，以部署版配置为准）属于**Codex 自己的状态空间**。**不要把两者合并**，也不要让 `workspace/` 覆盖 `CODEX_HOME`。
- `/tmp/OpenHarnessWeb/` 只承载平台受控临时数据；不得把官方 `CODEX_HOME`、认证 Socket 或原生进程凭据拷入临时上传区。
- 通过官方配置允许的每 UID `AGENTS.md`/行为模板变更，属于**管理员受控配置**，不是授权修改官方二进制；必须验证文件发现顺序，并留存旧版本以便回退。

**官方组件自身的正常写入例外：** 原生 Codex 在有效登录、执行任务、归档时自行更新 `CODEX_HOME` 是正常行为，平台应允许它按官方机制工作。禁止的是**平台或任务代码绕开官方流程直接操纵这些状态**，不能把“零侵入”误解成把官方运行目录设为完全只读从而让 Codex 无法工作。

开发人员/AI 任务的最小核查：**是否直接写了官方目录？是否调用了非白名单 RPC？是否改了官方程序或系统沙盒？是否让凭据流入日志？是否会影响原生会话恢复？** 任意一项为“是”，必须停止该实现，改用官方支持接口或平台侧隔离组件，并补充技术评审。

## 9. App Server 适配器与能力边界

### 9.1 通信与版本发现

- 每 UID 以其自己的 HOME/CODEX_HOME 启动一个 `codex app-server` 本地子进程；Backend 通过 stdio JSONL 请求/响应和异步事件通信，握手 `initialize`→`initialized`，填管理员锁定的 `clientInfo.name` 和版本。
- **使用部署版 Codex 的** `codex app-server generate-ts --out ...` / `generate-json-schema --out ...`（存在时）生成协议类型，并建立 API 版本兼容性检查。任何未验证/实验 API 默认关闭；启用须明确 capability 和测试覆盖。
- 后端中间的 `CodexAdapter` 不向 Web 直接透传 JSON-RPC 方法名和任意参数；前端只调用类型化平台业务 API。

### 9.2 官方能力与平台实现的明确分界

**原生 RPC 高危禁用清单（任何成员操作/审批均不能放行）：** 官方明确指出 [`thread/shellCommand`](https://learn.chatgpt.com/docs/app-server) **在 Thread 沙盒外以完整访问权限运行**，因此首版一律不向 Web 暴露、更不得由普通业务请求调用；`command/exec` 虽有 sandbox 参数，但属于独立执行入口，首版不提供任意调用权，仅允许经独立策略论证的可信内部健康检查；拒绝 `sandboxPolicy.type="dangerFullAccess"`、`"externalSandbox"`、默认全读 `fullAccess`、任意更改 `cwd/writableRoots`；`account/logout`、任意文件写入/外部插件注册/任意 MCP 配置同样不向普通前台开放。**每次升级必须重新枚举所有带命令、文件、Shell、PTY、配置和实验标记的新 RPC，默认拒绝，只有经明确审计的业务方法才能进入 allowlist。**

| 能力 | Codex 原生可用方式（以安装版实测为准） | **平台必须自行实现的部分** |
| --- | --- | --- |
| Thread 创建、恢复、读历史、归档 | `thread/start`、`thread/resume`、`thread/list/read`、`thread/archive/unarchive`（兼容性核验） | `webSessionId ↔ threadId` 映射、数字 sessionN、重命名/分组/置顶、软删除、一致性补偿 |
| 任务与对话 | `turn/start`、`turn/steer`、`turn/interrupt`；事件通知 | 附件处理、会话队列、任务状态机、幂等、并发锁、暂停/失败恢复 |
| 原生增量 | `item/agentMessage/delta`、工具/计划/状态事件、`turn/completed` 等 | 事件包、路由、断线补传、Markdown 日志与手动切视图、前端虚拟滚动 |
| 审批 | App Server 服务器→客户端审批请求以及批准/拒绝响应 | 管理员权限天花板、审批超时、两客户端互斥、风险信息展示、审计 |
| 模型和强度 | `model/list` 及模型支持参数 | 管理员过滤、用户选择与失败提示、按会话持久化 |
| 登录 | `account/login/start` 设备码等受支持方式、完成通知、账号状态 | **只在管理员后台**引导、UID 选择、安全状态管理、异常诊断与重登录 |
| 使用量/限制 | Codex 当前版提供的账号与 token 信息 | 友好展示、缺失时不伪造数值、管理员资源配额是独立限制 |
| 文件与附件 | 具体图像/资源输入接口、可能存在 `thread/attachment/*` 等 | **完整文件上传/下载/网盘/ZIP/预览/安全引用**；不能将原生附件接口当通用文件服务 |
| Skills/Rules | 官方版本支持的技能发现/指令机制 | 会话独立存储、审核、可控注册与版本；用户上传不等于自动执行 |
| 沙盒 | Linux bwrap/seccomp、Permission Profiles、managed requirements（按实际版本） | **强制工作区边界验证**、文件服务访问控制、跨会话阻断、systemd 资源限制 |

部分接口名称、可选参数、事件结构/审批变体会随 Codex 版本变化，以上表示集成方向而不是无条件可调用保证。平台应提供能力表和版本锁定，并在升级前跑全套契约/隔离测试。

### 9.3 Adapter 契约（为其他 Harness 预留）

`HarnessAdapter` 至少暴露：`capabilities`、`health`、`loginStatus`、`listModels`、`create/resume/read/archiveThread`、`start/steer/interruptTurn`、`respondApproval`、`subscribeEvents`、`usage`、`shutdown`；按能力标志区别不支持的操作。平台内部使用标准化 `ConversationEvent` 与 `TaskState`，同时保留**原生原始事件**以免丢失未来重放信息。首版只有 `CodexAdapter` 实现；不提供切换不同 Harness 的假 UI，也不使用 Agents API。

### 9.4 Codex 原生协议的实际易踩坑清单（开发必须逐项核对）

| 原生特性/已知风险 | 真实影响 | OpenHarnessWeb 的具体处理要求 |
| --- | --- | --- |
| `stdio` 是双向 JSON-RPC/JSONL | 服务器不仅回复请求，还可主动推送通知/审批请求 | **stdout 只作 JSONL 协议通道、stderr 单独收集**；单独 Reader/Writer，按 ID 路由响应，按 thread/turn/item 多级路由事件；不能把子进程普通终端输出混进协议 |
| `initialize` 后需要完成 `initialized` 通知 | 漏握手、启动重连时序错乱会导致调用失败 | 同版本 Schema 校验、握手状态机、超时/重试/实例标识、协议版本不一致立即停止新任务 |
| `turn/start` 可覆盖 `cwd`、sandbox、model、effort，部分设置延续到后续 Turn | 某次意外扩权可能持续影响后续任务 | **每次启动/恢复/执行 Turn 都重新检查并下发完整有效策略**；拒绝保存或沿用非管理员许可的工作区和权限配置 |
| `workspaceWrite.readOnlyAccess` 和 `readOnly.access` 默认 `fullAccess` | 指定可写 workspace **不代表其他路径不可读** | 每次必须显式选择安全的 restricted 读取根或经验证等效 Profile；对 Token/其他 session 做负向读测试 |
| 官方 `:workspace` Profile 对 `.git/`、`.agents/`、`.codex/`、`.aws/` 等目录有保护 | 用户希望在 workspace 完成版本控制/构建时，实际写权限可能比“workspace 可写”更窄 | 保留官方安全保护；用可信 Git/项目工具或经审计的受控工作流解决正常任务，不通过关闭整套权限限制换取方便；Web 网盘的文件操作独立于 Codex 沙盒权限 |
| `thread/shellCommand` 完全不继承 Thread 沙盒 | 浏览器若能触发，会绕过任务权限边界 | **平台 RPC Allowlist 永不开放该方法**；任何“运行一条命令”需求转为受控执行模式中的 Codex Turn，不允许 Web 终端快捷绕行 |
| `command/exec`、TTY/进程写入接口有独立执行语义 | 可能绕开每会话任务队列或缺少完整策略 | 首版普通成员一律禁止；可信内部健康检查也必须独立指定安全 sandbox、cwd、argv、超时和审计，最好用平台自有预检器 |
| `sandboxPolicy.externalSandbox` 告诉 Codex 跳过自身 sandbox | 很容易因误用绕开首版 S09 | 首版禁用；任何管理员策略也不得把它当作方便的“完全访问”兜底 |
| `thread/delete` 是原生永久删除，且可能删除派生后代 | 直接调用会破坏登录后仍想恢复的历史线程 | 平台先进行**自己的软删除**，原生永久删除延迟到保留期结束并严格核对影响范围；归档不等于删除 |
| `thread/archive` 可涉及派生线程 | 一次归档可能影响不属于用户当前选择的关联历史 | 本项目不允许 Fork；在调用原生归档前检查派生关系和返回通知，失败进行状态对账 |
| `skills/extraRoots/set` 是 **App Server 进程级**额外发现根 | 每 UID 共用一个 App Server，设置 session1 Skills 根可能影响 session2 的发现/缓存 | **禁止将某个会话私有 Skills 目录设成全 UID 的进程级根**；优先按文档允许的 cwd 范围发现/适配，并测试真正执行和生效范围 |
| `skills/list.perCwdExtraUserRoots` 支持按 cwd 附加扫描位置 | 只是发现接口的范围，不代表命令执行安全或自动加载生效 | 会话匹配、启用状态、平台文件读取权和 Codex 实际生效范围**分开验证**；跨 session 负向测试 |
| MCP Server/插件可能在工具沙盒外初始化 | 一份用户 Skill/MCP 配置可能获得超出 workspace 的进程能力 | 首版禁成员自定义执行型 MCP，不把系统登录凭据/环境变量传给不可信插件 |
| 原生审批是**服务器发给客户端的请求**，而非普通通知 | 如果 Adapter 设定默认同意，浏览器权限边界被整体绕开 | **必须自写显式默认拒绝的审批处理器**，未知请求、无会话/权限、掉线、超时都拒绝或安全停止；决不能对未知 ServerRequest 自动回应 accept |
| 官方 SDK 的示例/内部默认值未必适合此平台 | 部分开放实现中的便利性默认值与强隔离目标不同 | 仅把官方 SDK/示例当接口参考，不盲复制其宽松默认处理；特别复查审批和文件/网络默认值 |
| `fs/watch` 等文件 API 接受绝对路径 | 直接透传会泄露 HOME/跨会话文件变化 | 浏览器不调用任何原生文件 API；统一走受控 Worker 文件 ID 服务 |
| 原生附件可以接受本地路径或特定资源类型 | `fileId` 不等于 Codex 能直接理解的某个文件 API | 由 Worker 映射、校验和受控暂存，按所装 Codex 的文件输入能力适配；不把服务器任意绝对路径传给原生接口 |
| 增量事件可能有同 item 的 delta 和最终全文 | 不精确归并会产生重复文字、漏字或串会话 | 按 `(threadId, turnId, itemId, seq/offset)` 识别事件，历史重放和完成时重建统一状态；保留原始事件供核对 |
| App Server/CLI 版本快速变化 | 方法名、枚举、默认安全策略、认证能力会变 | Schema 版本锁定、原生方法 Allowlist、黄金样本回归、安全负向矩阵，升级失败即停止推广 |

官方证据：[App Server 协议文档](https://learn.chatgpt.com/docs/app-server)、[Permission Profiles 文档](https://learn.chatgpt.com/docs/permissions)、[原生 SDK 的审批处理相关源码（检查实际版本）](https://github.com/openai/codex/blob/main/sdk/python/src/openai_codex/client.py)。**本表是适配风险清单，不是建议直接使用 Python SDK；本项目仍以 Node.js + TypeScript 自行实现受控 Adapter。**

## 10. 事件管道、日志和实时回放

### 10.1 事件包及写入顺序

平台事件主键采用 `(webSessionId, seq)`，seq 在单一会话严格单调；推荐标准包：

```json
{
  "eventId": "evt_...",
  "webSessionId": "ses_...",
  "codexThreadId": "thr_...",
  "turnId": "turn_...",
  "seq": 1024,
  "occurredAt": "2026-11-30T08:00:00Z",
  "source": "codex-app-server",
  "kind": "message.delta",
  "payload": {"text": "新增内容"},
  "nativeMethod": "item/agentMessage/delta",
  "schemaVersion": 1
}
```

保留原生 App Server 每条请求/事件的合法、可观察结构和响应关联，按权限清理敏感凭据；**不保存没有对客户端公开的模型私有思维链**。事件包含用户消息、Codex 回复及 Markdown、推理摘要、计划/进度、工具/命令、stdout/stderr/退出码、Diff、文件变更、附件引用、错误、中断、重试、上下文压缩、完成与审批等。

业务服务的基本顺序：收到 Codex 事件 → 验证归属 thread/turn → 分配会话 seq → 可靠写入 `events/` 的追加原始段 → 以 checkpoint/事务提交记录可见的 seq → 增量转换 `log.md` → WS 广播。重启可根据已提交事件重建 `log.md` 和 Web 回显，避免重复拼接 `delta` 和完成后的全文。用户输入和 Web 审批决定也必须记录为独立事件。

持久化可选 **事件日志为 source of truth**、DB 只记录索引和高水位。重复到达的原生通知以 `threadId/turnId/itemId/offset`（或同版本可用字段）去重；不能凭文本内容相等就丢掉本来重复说出的字。`log.md` 写入须串行、原子追加或按片段生成，Markdown 转义未经信任的代码/路径，段落及时 flush。

### 10.2 流协议与恢复

- WS 订阅请求只接受已鉴权的 `webSessionId` 与上次 `seq`；服务端先按页回放遗漏事件，再跟上 live 流；发送 ack/心跳、执行发送队列容量上限和慢客户端断连后的重连游标。
- 对每个连接使用**会话与用户双重路由键**，不因共用一个 UID 的 App Server 或多个浏览器而把事件广播错。浏览器重连不重放重复项，也不丢最后完成状态；无法回放的游标须返回明确重建提示。
- 日志视图单独用受限 `GET /sessions/:id/log?offsetBytes=N` + 追加通知/WS 日志增量，按 UTF-8 边界截取；文件轮转时用 `logGeneration + offset` 明确换代，禁止读取到其他会话的同名 `log.md`。
- 大量增量需服务端合并/背压，但**持久层不丢事件**；前端按 100–250ms 等可调节奏批量更新，历史窗口虚拟化，未展开工具输出按需加载。实时内容与历史列表的响应式更新分离。

### 10.3 `log.md` 模板和保留

可读 Markdown 按时间/轮次包含：用户提示词和附件文件 ID（提供平台内可点击的受控引用）、公开推理摘要、计划、回答、工具活动、命令+结果、Diff/文件变更索引、错误/审批/中断、最终状态。大型 stdout/stderr 只记录合理截取并链接到内部 `commands/`，不无限嵌入巨量内容；附件真实二进制不内联到日志。

事件与日志默认保留，按管理员配置进行分段、压缩与轮转，优先保留索引/可回放能力；**不得在未通知或未明确设置保留策略时清空工作区**。

## 11. 任务队列、审批一致性与故障恢复

### 11.1 状态机与执行顺序

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> running
    running --> awaiting_approval
    awaiting_approval --> running: allow
    awaiting_approval --> rejected: deny / timeout
    running --> completed
    running --> failed
    running --> interrupted
    queued --> cancelled
    failed --> queued: explicit retry
```

另设 `recovering`、`blocked_auth`、`blocked_sandbox`、`blocked_quota` 等不正常状态，不能把已发起但未知结局的 Codex turn 盲目重新调用导致重复执行。可见任务队列应说明当前任务是继续执行、等待审批还是排队下一轮。

- 同一 Thread 同一时刻最多一个真实活动 turn；跨会话/跨 UID 可并行，但受用户配额和中央电脑全局容量限制。
- 任务请求带幂等 `requestId`；服务端事务性领取 Worker、分配锁、更新状态。中断、steer、审批响应根据当前 turn/approval 版本执行 CAS，失败显示已变更而不产生另一决定。
- App Server 掉线后先检查原生 thread/turn 现态，恢复订阅、对账和补传；遇到是否已执行不可确定的外部副作用，标成需管理员处置，绝不擅自重新跑破坏性任务。
- 因登录失效、网络问题、文件传输失败、安全阻断、版本不兼容、工作区资源不足等异常，前台给可理解错误和任务状态；管理员后台保留详细诊断/安全事件、干预和恢复入口。

### 11.2 资源配额初始建议值【后台可改】

| 指标 | 建议默认值 / 策略 |
| --- | --- |
| 单文件上传 | 512 MiB |
| 一次原生文件夹上传 | 2 GiB、最多 5,000 文件；深度建议 32 级 |
| 单个 ZIP | 512 MiB 压缩；解压后合计 2 GiB、最多 5,000 条目、深度 32、压缩比阈值另配 |
| 同一成员同时运行的任务 | 3 个（额外排队）；全局同时任务数按机器能力定 |
| 单个任务时间 | 60 分钟默认上限（包含审批等待是否计时需按状态配置） |
| CPU / 内存 / PID / 文件描述符 | systemd/cgroup 受控，管理员按成员调整，防 OOM 连带影响 |
| 成员磁盘空间 | 按中央电脑容量由管理员配置；同时考虑 `workspace/shared/events/inbox` |
| 工作区文件 | 默认**无按时间自动删除**；删除前用户/管理员明确动作 |
| shared 附件与事件日志 | 默认保留，达到可配置阈值时提醒/归档/管理员清理 |
| 审批等待 | 建议 10 分钟超时默认拒绝，后台可改 |

以上是默认配置，不代表功能阉割；管理员可以按用户提高/降低配额，用户不能自行突破。

## 12. 后端业务 API 设计（拟定契约）

**统一约定：** 以下是平台**自有 REST/WS API**，不是官方 App Server RPC 名称。`/api/v1` 版本化，统一鉴权、RBAC、CSRF、输入 Schema、速率限制、结构化错误、请求 ID；`sessionId` 永不作为越权授权条件的唯一依据。所有文件引用都用服务端发放的 `fileId`，禁止浏览器提交服务器绝对路径。

| API | 业务语义/关键权限 |
| --- | --- |
| `POST /auth/login`、`POST /auth/logout`、`GET /me` | 仅 Web 平台登录/退出；`me` 只包含普通成员可知的产品权限 |
| `GET/POST /sessions`、`GET /sessions/:id` | 当前用户会话列表、新建、读取，模型/状态/权限视图 |
| `PATCH /sessions/:id` | 重命名、组、置顶、归档状态、模式/允许的模型及强度（分字段权限） |
| `DELETE /sessions/:id` | 中断并安全软删当前用户会话，防重复/竞态；需要明确确认 |
| `GET /sessions/:id/messages?cursor=` | 历史分页与工具详情索引 |
| `POST /sessions/:id/turns` | 消息文字 + `fileId[]` + 幂等键，严格后端绑定模型/sandbox |
| `POST /sessions/:id/turns/:turnId/steer` | 当前任务追加/调整（能力支持才允许） |
| `POST /sessions/:id/turns/:turnId/interrupt` | 受控中断 |
| `GET /tasks`、`POST /tasks/:taskId/cancel` | 当前用户任务队列/取消；管理员全局审计分开 |
| `GET /sessions/:id/approvals`、`POST /approvals/:id/decision` | 允许/拒绝、幂等、审批类型上限；不透传原生权限扩展参数 |
| `GET /sessions/:id/tree?pathId=` | 当前 workspace 文件树；客户端用受控相对定位符而非绝对路径 |
| `POST /sessions/:id/files/uploads/init`、`PUT /uploads/:uploadId/chunks/:n`、`POST /uploads/:uploadId/complete` | 分块/完整性/配额/分类/暂存到 inbox 的流式上传 |
| `GET/PATCH/DELETE /sessions/:id/workspace/items/:fileId` | workspace 列表、在线编辑/修改/删除；另配创建/移动/重命名/目录下载 API |
| `POST /sessions/:id/workspace/extractions` | 将已授权 ZIP 安全解压到当前 workspace 相对目标 |
| `GET /sessions/:id/files/:fileId/preview`、`GET /sessions/:id/files/:fileId/download` | workspace 或已交付 shared 文件受控预览/下载；支持 HTTP Range |
| `GET/POST/PATCH /sessions/:id/rules`、`/skills` | 上传关联、审核状态、受控启停、版本管理 |
| `GET /sessions/:id/events?afterSeq=`、`GET /sessions/:id/log?generation=&offset=` | 补传事件/独立日志视图增量 |
| `GET /me/models`、`GET /me/capabilities` | 动态模型/强度、管理员过滤、版本/能力匹配 |
| `WS /api/v1/live` | 以会话归属验证的订阅、事件、审批通知、队列/健康变化，断线补传 |
| `/api/v1/admin/users/*`、`/bindings/*`、`/accounts/*` | **管理员专用**账号、Linux UID 初始化/绑定、Codex 登录维护、实例启动/停止 |
| `/api/v1/admin/policies/*`、`/quotas/*`、`/audit/*`、`/diagnostics/*` | **管理员专用**策略、资源、全员聊天审计、环境预检/异常 |
| `GET /api/v1/admin/compatibility`、`POST /api/v1/admin/compatibility/check` | **管理员专用**基线/已安装版本/升级候选/兼容状态（见第 15 章） |

大文件上传采用 Worker IPC 流，Gateway 不缓存整个文件在内存或可访问所有用户 HOME；跨会话相同内容也不能因哈希相同而绕过 `fileId` ACL。所有错误响应隐藏服务器真实 HOME 路径及 UID 映射；管理员诊断可按权限看到更多信息。

## 13. 数据模型、事务与数据寿命

建议 SQLite WAL 为平台控制状态的权威索引，`sessionN/events/` 为事件原始数据，`workspace/` 为用户工作数据。必要实体与字段如下：

| 实体/表 | 主键及核心字段 | 不变量 |
| --- | --- | --- |
| `web_users` | `id, username, password_hash, role, status, created_at` | 唯一用户名，密码哈希不回显 |
| `os_bindings` | `id, web_user_id, uid, gid, home_path, codex_home_path, state` | 绑定/UID 唯一，普通 API 无法修改 |
| `codex_instances` | `uid, binary_version, binary_sha256, pid, health, auth_state, last_seen` | 一个 UID 一个 App Server；无凭据明文 |
| `sessions` | `id, owner_id, local_seq, dirname, thread_id, harness, title, group_id, archived, pinned, mode, status` | `(owner_id, local_seq)` 唯一；线程/目录映射不得漂移 |
| `session_groups` | `id, owner_id, name, order` | 分组只属于本人 |
| `turns` | `id, session_id, native_turn_id, model, effort, status, revision` | 同一 Session 只允许一个活动 turn |
| `tasks` | `id, session_id, turn_id, request_key, state, priority, deadline, lease_owner, retries` | 领取事务+幂等；跨 UID 无误重试 |
| `approvals` | `id, session_id, turn_id, native_req_id, expires_at, decision, decided_by, revision` | 只有一个最终审批决定；超时默认拒绝 |
| `event_index` | `session_id, seq, segment_path, offset, length, native_event_key` | 会话内 seq 唯一，可恢复/去重 |
| `files` | `file_id, owner_id, session_id, zone, relative_path, size, sha256, type, revision, state` | zone=`workspace/inbox/shared`，无跨会话 URL 绕过 |
| `uploads` | `id, session_id, owner_id, target, chunks, expected_size, expires_at, state` | 只在有效期和配额内完成提交 |
| `rules_skills` | `id, session_id, kind, version, approval_state, effective_state` | 上传与启用严格分离 |
| `role_policies / quotas` | `role, user_id, capability, limits, updated_by` | 策略对所有业务入口生效 |
| `settings` | `name, value, locked_at, revision` | `clientInfo.name` 的两次解锁受控记录 |
| `audit_events` | `actor, action, object, decision, request_id, time, risk` | 不可由普通用户改写；管理员可查询聊天/风险 |
| `compatibility_baselines` | `id, codex_version, artifact_hash, schema_hash, policy_hash, status, verified_at` | 只允许已验证基线投入生产 |

`meta.json` 是会话目录内的**可恢复索引**，而不是可以独立决定授权的身份来源；DB 与文件恢复时通过签名/校验/唯一约束对账。写入事件和更新水位需要原子协议；崩溃后扫描未索引尾部事件只可在归属校验后补录。删除时同时考虑原生 `thread/delete` 可能立即永久删除并波及后代（官方行为），所以软删除期间**不得立即调用不可逆的原生永久删除**；仅在回收窗口结束且通过影响分析后执行原生与文件清理。会话改名和归档同步需对账机制，避免仅改 Web 标题而被原生状态悄悄覆盖。

## 14. 前端体验、统一视觉与性能

### 14.1 页面与组件布局

- 桌面工作台：左侧会话导航（搜索/分组/置顶/归档）、中间 Codex 原生风格聊天与提示输入/附件、右侧可按需停靠的文件树/预览/Diff/计划/任务面板；顶部可见模型、强度、执行模式、运行状态。回显**左上角**放「原生回显 / 日志回显」切换。
- 移动端：左侧会话抽屉、聊天主视图、可切换的文件/任务/审批抽屉；大触控目标和安全的拖放降级；浏览器默认不启动语音、Shell、远程桌面功能。
- 会话的消息、工具调用与审批用 Codex 风格密度、层级与清晰的状态色；深色/浅色统一 token（色板、间距、圆角、字体、图标、动效），禁止不同页面各自引用不相容的完整 UI 主题。
- 消息渲染支持 Markdown、代码高亮、可复制代码块、可折叠工具、可见推理摘要、Diff 与附件卡。**不渲染来自用户文件的任意 HTML/SVG 活内容**。前端文案不暴露 UID/SSH/Linux 绑定。
- 账户设置只处理 Web 用户可管理的 Web 密码/偏好；任何 Codex 账号登录/注销/重绑均不出现在普通成员前台。

### 14.2 长会话性能目标【建议验收预算】

- 虚拟滚动，只挂载可视消息及缓冲区；按需加载历史消息和工具输出，不在页面初始化时载入所有 JSONL/Markdown。
- 增量事件按 UI 帧/定时窗口合并，按单会话、单 item 更新；切换会话终止过期订阅/异步任务；单条超大消息保留渐进展现和全文按需展开。
- 建议以代表性家庭电脑浏览器测量：数万条消息仍可进入会话；首次可交互时间、滚动帧率、内存和数十分钟持续流式处理均设性能预算。数字阈值在测试机器选定后定为可执行指标，**不能凭 README 宣称已满足**。
- 多标签/多浏览器订阅共享后端事件源，但每个标签需有自己的游标和前端状态；多用户 UI、文件与日志任意并发不得串号。

## 15. Codex CLI / App Server 版本基线与升级兼容体系【新增，首版必做】

### 15.1 用户提出的风险和原则

官方 `codex` 升级可能引起：App Server RPC 参数或事件变化、审批状态变化、模型/强度枚举变化、认证逻辑变化、Skill/Rule 发现变化、沙盒策略语义变化、默认目录变化、二进制安装/运行环境变化。**这些都可能让 Web 套壳功能失效或出现安全退化**。

特别要关注**认证入口的长期变化**：目前官方文档对公开/开源 App Server 集成有新的「Sign in with ChatGPT」迁移建议；本家庭项目仍按已确认偏好把**原生设备码登录放在管理员后台作为首选**，但每次版本评估应核查原生设备码接口是否继续受支持，如官方移除则记录为兼容性阻断并只在管理员后台研究官方可用兜底方式，不得未经确认把家庭成员引到前台登录。此类演进与是否单独申请 OpenAI API Key 是不同问题。[官方参考](https://learn.chatgpt.com/docs/app-server)

因此：**不能在生产中央电脑上自动跟随 `latest`**。每次开发和部署针对一个**可精确复现的 Codex 基线**；发现新版本后先对比官方版本与基线，生成有差异的适配补丁，实测通过才推广，失败继续保留旧版本。

### 15.2 “Codex CLI 版本”和“App Server 版本”的关系

当平台通过同一个官方 `codex` 二进制执行 `codex app-server` 子命令时，**CLI 与内置 App Server 来自同一构建产物，不应随意编造两个独立版本号**。必须另外记录当前原生协议的 Schema 指纹和实际握手/功能探测结果；未来如果官方将 App Server 独立发布或服务器报告不同构建版本，再分别记录。

**当前总体设计阶段尚没有为本项目安装、执行并验收某个确定的 Codex CLI 版本，所以“正式兼容基线版本号”状态是 `PENDING_VERIFICATION`，不应以某个 GitHub 最新版本或 Issue 中提到的版本假装已锁定。**第一次开发环境预检/安全 POC 后，以真实已通过的版本生成基线并冻结。

### 15.3 在项目源码树内固定“AI 一定能找到”的资料

未来**项目代码仓库的根目录**应包含 `AGENTS.md`，这是 Codex 等开发 Agent 启动时常见的项目指导入口；**必须明确写明**：“修改 CodexAdapter、App Server、认证、沙盒、上传和审批前，先读取下列兼容性文件；不得假设运行环境允许最新版本。” 实际资料如下（路径相对于未来源码仓库根）：

```text
AGENTS.md                                 # 顶层 AI 开发约束与阅读顺序
README.md                                 # 项目介绍、当前受支持基线链接
docs/
  requirements/
    OpenHarnessWeb-Requirements-Architecture-v1.0.md
  compat/
    codex/
      README.md                           # 给 AI/开发者看的版本决策、升级历史与排障入口
      baseline.json                       # 机器可读的当前“已验证”基线（唯一权威）
      compatibility-matrix.md             # 已测试版本、通过/失败、原因与已知偏差
      rpc-allowlist.md                    # 平台实际允许的原生方法及危险/禁用接口
      security-invariants.md              # 强制沙盒、禁止完整权限、负向测试清单
      schemas/
        {codex版本}/typescript/           # 用该版 codex app-server generate-ts 原样生成
        {codex版本}/json-schema/          # 用该版 generate-json-schema 原样生成
      fixtures/
        {codex版本}/                      # 脱敏后的握手、审批、消息 delta、工具、错误样本
      diffs/
        {旧版本}-to-{候选版本}.md          # Schema/行为/安全差异与适配结果
scripts/
  codex-baseline-capture                  # 采集版本、哈希、Schema、探测信息（未来开发）
  codex-compat-check                      # 比较和验证候选升级（未来开发）
```

**查找顺序写死：** 根 `AGENTS.md` → `docs/compat/codex/README.md` → `baseline.json` → `security-invariants.md` / `rpc-allowlist.md` → 版本 Schema 与 Fixtures → 对应 Diff。`AGENTS.md` 还须要求任何更改前复核官方文档和已安装 Schema，测试结果不得编造。以上是项目开始后应落盘并纳入 Git 的**规范文件位置与内容合同**，当前不声称代码仓库/脚本已经实现。

### 15.4 `baseline.json` 必须记录的字段

示例结构（所有 `<...>` 均为采集后真实替换的占位，**不能直接发布成有效基线**）：

```json
{
  "schemaVersion": 1,
  "status": "PENDING_VERIFICATION",
  "capturedAt": null,
  "codex": {
    "distribution": "npm-or-official-binary",
    "packageOrReleaseTag": null,
    "cliVersionOutput": null,
    "resolvedExecutablePath": null,
    "executableSha256": null,
    "gitTagOrCommit": null
  },
  "appServer": {
    "source": "same-codex-executable",
    "reportedVersion": null,
    "protocolSchemaSha256": null,
    "schemaDirectory": null,
    "initializeCapabilityHash": null,
    "experimentalApi": false
  },
  "execution": {
    "linuxDistroKernel": null,
    "nodeVersion": null,
    "bwrapVersion": null,
    "seccompCapabilities": null,
    "permissionProfileSha256": null,
    "systemdUnitProfileSha256": null
  },
  "tests": {
    "protocolContract": "NOT_RUN",
    "streamAndApproval": "NOT_RUN",
    "crossSessionAndCredentialDenial": "NOT_RUN",
    "safeEditNoExecute": "NOT_RUN",
    "controlledExecCompatibility": "NOT_RUN"
  }
}
```

还应在平台部署端保存一份**不可由普通成员修改**的只读当前生效版本记录，例如 `/usr/local/OpenHarnessWeb/config/codex-baseline.json`。这是运行端的核验副本，**源码仓库 `docs/compat/codex/baseline.json` 是未来 AI 开发者需要首先读取的权威源记录**；部署版本与代码仓库基线不一致时后台必须报警。

### 15.5 基线采集与候选升级比较流程

1. **冻结**：管理员统一安装带具体版本号的 Codex（npm 如 `@openai/codex@<已验证版本>`，或锁定官方 Release 二进制及 SHA-256），全 UID 共用受控可执行文件但认证数据独立。关闭自动更新或外部覆盖安装路径；安全升级走显式流程。
2. **采集**：记录 `codex --version`、绝对路径、`sha256sum`、来源 Tag/Commit/安装渠道、Node/内核/bwrap/systemd 版本；执行官方明确提供的 `codex app-server generate-ts --out ...` 和 `generate-json-schema --out ...` 导出与此二进制**完全一致**的协议快照。官方文档明确这些 Schema 与生成时的 Codex 版本对应。[官方依据](https://learn.chatgpt.com/docs/app-server)
3. **采样**：用隔离测试账号/UID，记录并脱敏握手、动态模型/强度、登录状态、会话/turn、消息 delta、工具、审批、错误、补传/恢复等真实协议样本；记录每一项是否稳定 API、实验 API 或平台自主实现。
4. **对比候选**：在独立候选安装路径生成候选 Schema，机器比较方法新增/移除、参数 required/optional、枚举、事件/审批 payload；结合 GitHub Release Notes、变更提交和官方文档做**语义差异**分析。不只比较版本号、字段名，尤其检查行为默认值与沙盒策略。
5. **自动兼容检查**：跑 Adapter 单测和脱敏 Fixtures 重放；通过预检检查 Workspace ReadOnlyAccess **不是 `fullAccess`**，危险 `thread/shellCommand`、`command/exec`、`externalSandbox` 与新危险 RPC 均被后端白名单拒绝。
6. **真实回归**：在隔离测试 UID/Session 对候选二进制做双 UID/双 Session 并发、审批准入/拒绝、文件/ZIP、长会话、登录态恢复、沙盒与系统程序编译测试、升级后 thread 恢复。**所有安全负向用例必须全部通过**。
7. **发布与回滚**：预先备份 SQLite/日志/配置元数据并检查原生 Thread 数据可恢复；分阶段切换受控版本别名/服务、重启受影响 UID 实例、验证健康。故障自动阻止继续推广，并回到**仍已保存的旧二进制和匹配 Adapter/配置**；先检查 DB/Thread 格式迁移能否回滚，不能恢复时停服并交管理员，禁止盲目降级破坏数据。
8. **留痕**：将每次 Diff、测试摘要、问题和新 `baseline.json` 的 Git 变更审阅后提交；后台显示当前已验证版、实际运行版、候选版、未通过项与回滚点。**发布即变更新的基线**，但历史版本目录与回归记录长期保留供 AI 对比。

### 15.6 版本状态策略

| 状态 | 行为 |
| --- | --- |
| `PENDING_VERIFICATION` | 尚未指定/实测基线；允许需求研究和安全 POC，**不宣称生产可用** |
| `VERIFIED_PINNED` | 版本、Schema 哈希、核心安全/功能测试一致；允许生产 UID 服务 |
| `CANDIDATE_TESTING` | 新版仅在隔离候选环境中测试；生产继续用已验证旧版本 |
| `BLOCKED_INCOMPATIBLE` | Schema、行为或沙盒负向测试失败，**拒绝升级**并记录原因 |
| `ROLLBACK_REQUIRED` | 发布后暴露关键缺陷，阻止新任务、保全数据、恢复经验证版本或交管理员处置 |

**AI 可追溯要求：** 每个 AI 开发任务/代码评审应在说明中引用正在使用的 `baseline.json` 的 Codex 版本和 Schema Hash；任何修改 Adapter 协议都要同步 Fixtures、RPC allowlist、兼容矩阵及安全测试。基础版本变更不能只改 package.json 或一次 `npm update`。

### 15.7 Codex 官方组件零破坏升级规程

这项规程的验收标准不是“新版本能启动”，而是**旧官方数据完整、原生登录态未被平台破坏、会话仍可恢复、隔离没有退化、且失败可停机回退**。

1. **官方二进制多版本并存**：以带版本和哈希的独立安装目录存放，当前生效路径通过管理员控制的版本指针选择；**禁止覆盖删除仍在运行的旧版本**，禁止在已有 UID App Server 运行期间静默把同一路径替换为新版本。当前进程实际 `exe` 哈希与目标指针版本需要双重校验。
2. **不在生产原生数据上试错**：候选 Codex 的所有安装、Schema 生成、配置迁移、登录和恢复测试，都必须在独立测试 UID、测试 `CODEX_HOME` 与测试 session 工作区中进行。需要复制样本时先脱敏，**不复制家庭成员真实认证 Token 至测试区**。
3. **平台代码兼容层与官方本体独立**：升级修复只改自有 `CodexAdapter`、类型映射、审批处理、权限校验和 UI；如某官方 Bug 无可安全公开接口绕过，则记录并阻断候选版本，**不要求修补官方二进制**。
4. **原生数据升级边界**：旧 Thread/Rollout 的格式变化可能不可逆。升级前按官方允许方式验证只读备份、线程恢复/归档/删除的实际影响与还原能力。需要原生迁移时必须证明是官方支持的迁移流程，否则停留在旧版本。
5. **双重锁定**：`baseline.json` 管理开发协议基线；运行端监控进程实际版本/二进制 SHA/生成 Schema 指纹；**不同 UID 不应悄悄跑不同官方版本**，避免同一平台 Adapter 接收混合协议。需要灰度可仅使用专门的测试 UID。
6. **最低可用与安全一致**：如果新 Codex 增加未知高危 RPC、取消原生隔离能力、变更 `readOnlyAccess` 默认、将某类工具移到沙盒外，则兼容性检查直接失败。**不能为兼容新版本而关闭沙盒、直接访问 Token、篡改官方 JSONL 或复用其他 UID 的账号。**
7. **回滚分两类**：只改了我们的 Adapter/UI，可快速回滚自研版本；若升级改变了原生 Thread/配置格式，要先证明旧 Codex 可重新读取，才允许自动回滚二进制；不兼容时冻结相关 UID 的新任务、保留证据并交管理员决定，不盲目覆盖恢复。
8. **升级后完整性核验**：对比旧/新官方程序的签名或 SHA、原生账号登录状态、存活 Thread 数、平台映射、关键事件与文件摘要；验证由 Codex 自己正常更新的原生文件，不因“Hash 改了”就被平台清理器误删。

官方组件出现无法通过公开协议修复的问题时，升级计划应把它列为**上游阻塞**，而不是扩展授权允许修改官方实现。必要时向上游报告最小复现，并在自有平台层做功能降级或用户可见的停止使用。

## 16. 安装、运维预检及管理员介入

### 16.1 安装及最小安全服务

- 程序安装在 `/usr/local/OpenHarnessWeb/`，必要运行库在其 `lib/`，配置/兼容版本记录在 `config/`；临时空间为 `/tmp/OpenHarnessWeb/`。Web 非 root 服务、root Broker、按 UID 的 Codex App Server、Worker 均通过可审计 systemd 单元管理。
- 官方 `codex` 依赖应当使用**受控、可独立卸载/回滚**的版本化安装位置。若中央电脑已安装别的 Codex CLI 供主人日常使用，**不得覆盖那份原生安装、全局 npm 环境或其 `~/.codex` 状态**；本平台的 Codex 可执行路径与 `CODEX_HOME` 必须明确记录。平台卸载仅删除自有系统程序和经过确认的服务，不默认删除任何家庭成员的原生认证/Thread 或 `workspace` 文件。
- 服务凭据、数据库、Cookie 签名密钥、日志与会话目录必须有权限和备份策略；应用升级不直接覆盖用户 `workspace/`。统一更新 Codex 可执行文件但保持每 UID 的独立 HOME/CODEX_HOME 和原生认证状态。
- 对内网/家庭路由提供 TLS；如跨公网访问，必须单独评估暴露面、双因素认证、代理访问控制和滥用限制，不把“家庭用”理解为无需基础安全防护。
- 日志记录安全操作、审批、管理员查看成员聊天与受控文件删除；日志内容可能包含私人聊天，必须细分管理员访问权和保存期，禁止把完整内容泄露到无关第三方遥测。

### 16.2 实际 Linux 环境体检

每次初装、增加 UID、变更 systemd 策略、Codex 版本升级或内核升级后，执行可审计的真实预检：

1. 当前 Linux 发行版、内核、cgroup v2、systemd、CPU/磁盘/内存、网络/TLS、版本及哈希。
2. 用户命名空间：核查 `user.max_user_namespaces`、发行版特有 userns 限制、AppArmor/SELinux、非特权 userns 开关、进程和 cgroup 资源限制；用**实际被限制的 UID**测试 `unshare`/bwrap 成功。
3. 你的故障案例 `sysctl -w user.max_user_namespaces=28633` 与 `unshare --user --map-root-user true` 说明用户 Namespace 曾受限；该命令只改运行时参数且只是简单探针，**不能证明 Codex 的实际嵌套 bwrap、seccomp 和文件边界就可用**；持久化设置需管理员确认且按发行版配置，不建议一刀切放宽系统安全组件。
4. 以真实 systemd 限制运行受控样例：当前 workspace 可读写，其他 session/UID/Token/`shared`/内部目录不可读取，超范围网络/Socket/设备不可达；必要编译器、测试工具和系统库仍能运行。
5. 以指定 UID 实测 App Server `initialize`、动态模型、设备码可用性、登录态、最短真实 turn、流事件、审批、线程恢复，核对 Permission Profiles 和安装版本 Schema。
6. `bwrap`/权限/回调/套接字失败时**拒绝新任务执行**并产生具体错误码、诊断项、管理员待处理；**绝不自动改为完全访问**。可读 UI 允许用户查看既有合法记录，不能误以为任务已启动。

### 16.3 故障分类与处置

| 类别 | Web 用户看到 | 管理员看到及可做操作 |
| --- | --- | --- |
| Codex 登录失效/额度/模型拒绝 | 本次任务无法启动、待管理员处理 | UID、Codex 账号状态、设备码重新登录/兜底方式、最近原生错误 |
| Namespace/bwrap/seccomp 不可用 | 执行环境暂不可用，任务保持失败/阻塞 | 内核/userns/systemd/Permission Profile 诊断与负向用例结果 |
| 任务未执行、卡住、审批丢失 | 清楚的任务状态/可申请管理员处理 | 任务/turn/event 游标、App Server 健康、超时、明确中断/恢复 |
| 上传/下载/预览失败 | 失败原因、是否重试/续传 | 配额、文件 ID/归属、Worker/磁盘/转换器错误与隔离日志 |
| 访问越界/危险操作 | 请求被权限策略拒绝 | 审计事件、攻击路径分类、冻结会话/停用成员/策略加强 |
| Codex 更新后不兼容 | 服务维护或任务暂不可用 | 基线/当前二进制/协议 Diff、候选测试、旧版回滚入口 |

## 17. 首版验收清单（完全纳入 step2 的 22.1～22.5）

本节所有条目都是**开发完成时必须提交证据的验收项**，当前为未执行状态。建议每项至少有可重复脚本、运行环境、Codex 基线版本和脱敏日志，特别标出失败安全行为。测试需要真实中央电脑 Linux 权限环境，不能只依靠 Mock。

### 17.1 多用户、身份与认证（对应 22.1）

- [ ] 至少两个真实 Linux UID、两个各自独立的 Codex App Server、两个不同 ChatGPT 登录身份，凭据/配置/线程完全隔离。
- [ ] Web 用户→UID 固定绑定；成员看不到 Linux/SSH/UID 管理，也没有 Codex 登录/退出/重绑入口。
- [ ] 管理员设备码优先登录、登录失效重登和账号重绑可用；其他官方登录方式作兜底验证。
- [ ] Gateway 服务重启/中央电脑重启后身份及有效登录状态能恢复；异常状态由管理员维护。
- [ ] 系统初始化填写客户端名，首次成功 OpenAI 登录后锁定，管理员二次解锁才可修改并留痕。

### 17.2 会话、模型、审批、日志、任务（对应 22.2）

- [ ] 创建/恢复/列表/历史、多会话、动态模型+强度、文字 delta、推理摘要、计划、工具、命令、Diff、完成/失败、中断的显示正确。
- [ ] 审批允许/拒绝/取消/超时、跨标签互斥、断线期间审批与恢复；用户批准不能扩大硬边界。
- [ ] 正在运行时追加 steer 或明确排队下一轮、任务中断/重试、队列顺序/状态/取消和多浏览器协同正确。
- [ ] 浏览器刷新、断线、后端重启、App Server 重启后的恢复和事件补传去重；无漏项/重复完成正文。
- [ ] 左上「原生回显 / 日志回显」手动切换；日志视图增量来自 log.md；原生视图始终来自 App Server 原生结构事件，无暗中 log.md 兜底。
- [ ] **首版**重命名、删除、分组、置顶、归档、取消归档都持久一致；`session1` 数字标签与原生 threadId 分离；不接管 CLI 旧线程、不做 Fork。

### 17.3 上传、文件网盘、附件与预览（对应 22.3）

- [ ] Web 多文件/文件夹原生上传、拖放、分块/完成确认，`sessionId + fileId` 附件校验，数量/大小/深度/配额与路径攻击拦截。
- [ ] ZIP 合法安全解压到当前 workspace，拒绝 ZIP bomb、符号/硬链接、绝对路径、`..` 和目录逃逸，ZIP 不提供包内预览。
- [ ] 规则与技能文件上传、审核、生效/禁用；Skill 脚本不能借启用绕过权限。
- [ ] 文本/代码/图片/PDF、DOC/DOCX、PPT/PPTX、XLS/XLSX 预览正常；HTML/SVG **仅源码**，绝不渲染；授权下载/Range 有效。
- [ ] `workspace` 网盘式新建/列目录/编辑/移动/重命名/删除/直接下载，长时间不用的文件不自动删除；Web 编辑与 Codex 并发文件改动有冲突反馈。
- [ ] `shared` 由可信 Worker 存放 Codex 回答附件及指定交付物，可多层引用，可查看/下载，普通成员不能在线编辑或随意写入。
- [ ] 跨 UID、跨会话、伪造 fileId、路径穿越、相同哈希文件串用、symlink/TOCTOU、越权的绝对路径引用全部拒绝。

### 17.4 强制沙盒与安全编辑/受控执行（对应 22.4）

- [ ] 当前 workspace 可读写；其他 session、其他 UID、Codex 认证文件、当前 session 内 `inbox/shared/events/state` 与特权 Socket 对任务工具不可读写。
- [ ] 原生 `workspaceWrite` 显式限制**读取根**，不会继承文档里的 `readOnlyAccess.fullAccess` 默认；Permission Profiles/managed requirements 对实际工具生效。
- [ ] 完全访问、外部沙盒跳过、任意 cwd 与审批提权一律拒绝；`thread/shellCommand` 在沙盒外执行这一接口不可能经成员业务 API 触发；独立执行 API 和新增危险 RPC 通过 allowlist 强制阻断。
- [ ] 安全编辑禁止 workspace 中内容**直接执行和 Bash/Python/Node 等解释执行**，不能用 `noexec` 或 Hook 的表面拦截代替。
- [ ] 受控执行在**Codex 原生 bwrap/seccomp** 中可运行合法项目代码/编译/测试，必要可信系统程序与依赖有效，网络/系统路径仍按管理员政策阻断；无首版 Docker/VM 依赖。
- [ ] 同 UID 多会话并发、各种 App Server 内置工具、MCP/插件可能的外部运行路径均经过攻击矩阵测试；外层 systemd/Namespace 与原生 bwrap 不冲突。
- [ ] sandbox 预检失败拒绝启动且没有完全访问回退；CPU/RAM/PID/磁盘/任务超时配额确实限制资源消耗。

### 17.5 并发、高负载与运维（对应 22.5）

- [ ] 同 UID 多会话和不同 UID 多会话并发，无权限、消息、日志、文件、审批、附件串号，包含两个浏览器同时观看与断线场景。
- [ ] 长会话分页/虚拟列表流畅，大量 stdout、几天的事件记录、多个会话切换、图片/Office 懒加载不会显著卡死普通电脑/手机。
- [ ] 一个用户 Worker/App Server 异常时其他 UID 任务仍可运行；中央电脑 CPU/内存/进程和存储限制不失效。
- [ ] 管理员可审阅所有成员聊天及危险行为；普通成员不能读取/操作其他成员会话；全部异常有管理员处置流程。
- [ ] 配额可后台修改，workspace 长期保留，shared/日志有可追踪保留/归档策略。
- [ ] **新增升级验收：** 基线档案真实可采集且在源码根 AGENTS.md 可发现；旧版与候选版 Schema Diff、脱敏 Fixtures、危险 RPC 审查、沙盒负向测试、升级阻断/回滚演练均有报告。

### 17.6 OpenAI/Codex 官方组件零破坏专项验收【首版强制】

- [ ] 平台安装、升级、卸载前后，原已安装的其他 Codex CLI 可执行文件、系统全局 Node/npm、用户个人 Codex 运行环境未被改写或破坏。
- [ ] 官方二进制内容哈希在运行期间不被平台修改；没有自编译替代、动态注入、改写官方沙盒逻辑或未文档化 Hook。
- [ ] 平台没有直接写 `CODEX_HOME` 认证、rollout JSONL 或原生索引；所有必要原生状态改变均能溯源到明确的官方接口/受控配置步骤。
- [ ] 不同家庭成员的 Codex 登录 Token 不会进入平台 DB、文件服务、事件/日志、浏览器、QA 测试样本、服务异常上报或其他 UID。
- [ ] 管理员登录、设备码重新授权、会话新建/恢复/归档/取消归档、正常执行和 Codex 自身写入原生状态均不因外层权限而异常失败。
- [ ] **故障注入**：Codex 进程中断、升级 Schema 不兼容、认证到期、Sandbox 启动失败、磁盘满、数据库失败、会话软删除期间崩溃；系统不会错误清理原生 Thread 或用户 workspace。
- [ ] **危险 API 测试**：Web 调用 `thread/shellCommand`、`command/exec`、`externalSandbox`、`dangerFullAccess`、任意原生配置修改、未知审批等均被后端拒绝，不能只依赖前端隐藏。
- [ ] **审批默认拒绝**：真实 App Server 发来的未知/过期/权限不足/无对应会话审批请求不被自动接受，断线及超时情况下不能越权执行。
- [ ] **会话专属 Skills**：同 UID session1 上传并启用技能，不会因为 `skills/extraRoots/set` 等进程级机制在 session2 中自动出现或获得权限。
- [ ] **版本化升级**：安装候选版、记录两个版本 Schema/哈希/行为差异、完成审批与安全回归、失败阻断、成功切换；回滚前检查原生数据兼容，不做不可逆盲回滚。
- [ ] 每次 AI 参与开发都能读取根 `AGENTS.md` 和 `docs/compat/codex/baseline.json`，并在交付结果中列明基线、触及的官方接口、禁区及通过的测试。

## 18. 设计决策、阻塞门槛及后续流程

### 18.1 不再需要用户重复确认的已定事项

1. 从零开发；后端 Node.js/TS，前端 Vue3/TS，统一 Codex 原生风格主题；九个开源库只借鉴优点，不直接使用底座。
2. 普通家庭成员仅使用 Web；默认 Web 账号对应独立 Linux UID，每 UID 一个 Codex App Server，管理员负责 Codex 账号登录/重登/重绑。
3. App Server 负责原生回显与审批，左上手动「原生回显 / 日志回显」；日志视图单独读 `log.md`，不做隐式自动兜底。
4. `session{N}` 是人工可读数字目录，独立于 threadId；每会话可信 Worker 管理 `sessionN/`；Codex 工具仅以其 `workspace/` 为工作范围。
5. workspace 是用户网盘可增删改查/直接下载；shared 是只读交付物/消息附件；上传先 inbox；rules/skills 受控启用；无 mydir/outbox/custom。
6. 首版包含完整会话管理（含删除/分组/置顶/归档/取消归档）和可见任务队列；不分叉/不接管原生 CLI 旧会话。
7. 安全编辑禁止工作区内容直接/解释执行；受控执行在**Codex 自带 bwrap/seccomp** 中允许项目构建/测试；无完全访问、无额外 Docker/VM 依赖。
8. HTML/SVG 只看源码、ZIP 无内部预览、常用 Office 新旧格式须能在线预览；管理员可看所有成员聊天。
9. 本稿新增：**正式开发与生产要锁定 Codex CLI/App Server 兼容基线，永久保存 Schema、指纹、测试样本和差异记录，并让 AI 通过根 AGENTS.md 可检索。**

### 18.2 仅保留技术验证门槛，不新增无谓产品选择题

| 门槛 | 未通过的处理 |
| --- | --- |
| 官方 Codex 原生 sandbox/Permission Profile 对 **读取** 的会话级隔离 | **停止受影响模式的发布**；补充系统级强制手段或报告需用户重新决定安全底座，不能声称已达标 |
| 安全编辑确实阻断间接解释/执行 | 禁用该模式的任务运行，直到可信工具路径可证明安全 |
| 同 UID App Server 中任何绕过沙盒的原生接口 | 放入禁用清单并验证不可达；无法封住则不开放对应功能/停止上线 |
| Codex 协议、设备码登录、Model/Effort 和审批在冻结基线的实际支持 | 以真实 Schema/实测能力补齐 Adapter，不能由网页假设接口存在 |
| Linux userns/seccomp/systemd 与编译工具兼容 | 管理员诊断并修复；fail closed，不降到完全访问 |
| Office 旧格式和移动浏览器预览稳定性 | 选受限、安全且可替换的内部预览器，用验收数据决定实现细节，不要求用户先选择组件 |
| Codex 升级引入默认宽读、沙盒外命令、新危险 RPC | 升级检查直接阻断；保留已验证二进制和历史 Schema |

### 18.3 参考及先后顺序

- 需求优先级：最新用户确认 → 《Requestment Check 261129 step2.md》 → 本总体规范的具体实现建议；若出现冲突，必须回溯用户最新决定并修订。
- 技术规范来源：[Codex App Server 官方文档](https://learn.chatgpt.com/docs/app-server)、[Codex Permissions 官方文档](https://learn.chatgpt.com/docs/permissions)、[Codex 官方 app-server 源码](https://github.com/openai/codex/tree/main/codex-rs/app-server)、[Codex Releases](https://github.com/openai/codex/releases)；**最终以固定的已安装 Codex 版本生成 Schema 为准**。
- 第三方经验：《OpenHarnessWeb-OpenSource-Research-20261130.md》，依次参考 codex-gateway 的 Vue3 UX、Raytto 的 Node/UID Worker、lezi 的原生视觉、wangru 的 Broker 思路（**未经许可不得复制源码**）、yepanywhere 的长会话性能，以及其他仓库的测试/API 设计。
- **下一阶段**仅在管理员/用户核对总体规范后，先完成安全与版本基线专项实测，再切分多次详细开发计划；当前不开始写产品代码、不承诺安全 POC 已通过。

## 19. 历史文档融合、需求追踪及冲突裁决

本总规范综合本轮附带的五份材料。来源内容若相互冲突，以**用户后发、明确作出的决定**优先；早期被否决的方案仅保留为禁止回流的反例，不再列为“待开发”。

| 原始材料 | 用途 | 处理方式 |
| --- | --- | --- |
| `QA-261129(2).md` | 全部早期至本次问答的时间线、需求产生过程、纠正与否决 | 判断先后顺序；完整保留为历史依据，不把早期回答当成最终需求 |
| `Requestment Check 261129 step1.md` | 第一轮 A～Q/U 等完整需求编号和早期设想 | 仅用于历史追溯；被 step2 和后续用户新决定覆盖的条款不生效 |
| `Requestment Check 261129 step2.md` | 经后续 QA 修订的功能需求、删除项、22.1～22.5 验收全选 | **本总规范的主要功能需求依据**，全部已定条款有效 |
| `九个 Codex Web 开源项目调查与可借鉴设计-20261130.md` | 功能成熟度、Bug、技术栈、安全弱点、许可证 | 用于工程参考，不继承第三方不安全实现；不选择任何一个为直接底座 |
| `总体需求及技术细节规范 v1.0（待核对）.md` | 先前的统一架构、API、事件、权限、兼容基线 | 全面吸收并增加官方组件零侵入保护和 App Server 特定陷阱清单 |

### 19.1 step2 编号与本规范章节映射

| step2 范围 | 主要内容 | 本规范对应章节 |
| --- | --- | --- |
| A01～A21、B01～B12 | 产品、硬约束、中央电脑、用户体验 | 0～2、8、18 |
| C01～C23 | Web/UID/Codex 三层身份、后台管理 | 3、7、16 |
| D01～D23、E01～E12 | 管理员登录维护、设备码、clientInfo 锁定 | 3、9、15 |
| F01～F71 | 会话管理、模型/强度、聊天、审批、预览、长会话 | 4、6、10～11、14 |
| G01～G55 | 上传/附件 fileId、ZIP、下载和 shared/workspace 区分 | 5、6、12 |
| H01～H24 | Rules、Skills、AGENTS.md、MCP | 6、8、9 |
| I01～I40 | Markdown 日志、原生事件、实时回显、轮转 | 4.4、10 |
| J01～J45 | UID、沙盒、双模式、强制禁止完全访问、Hooks | 0、8、9 |
| K01～K17 | 非 root Gateway、root Broker、Worker、IPC、文件流 | 7、12 |
| L01～L10、M01～M20 | 每 UID App Server、Namespace/bwrap、系统预检与 fail-closed | 8、9、16 |
| N01～N23 | 管理员风险审计、配额、任务诊断、全员聊天查看 | 3、11、16 |
| O01～O17 | Web Session 与 Thread 映射、状态恢复、一致性、归档/删除 | 3～4、10～13 |
| P01～P14 | Harness 适配架构、Codex 首版范围 | 1、9 |
| Q01～Q08 | 第三方项目及参考价值 | 2、18、项目调查报告 |
| X01～X47 | 被否决/替换的历史路线 | 第 0、1、5、8、18 章中作为明确排除与限制 |
| U01～U30 | 原问题的已定/暂缓/不提供结论 | 本规范按有效结论归入上述对应功能，未重新提出无谓选择题 |
| 22.1～22.5 | 已确认五组完整首版验收 | 17.1～17.5；**新增 17.6 官方组件零破坏验收** |

### 19.2 最容易发生需求回退的几项，特此冻结

- **没有**成员前台 OpenAI 登录、主动注销、重绑、设备码及中途取消业务流程；所有 Codex 登录工作归管理员后台。
- **没有**手机/电脑本地同步目录、`mydir/`、上传后自动生成需要粘贴 CLI 的路径提示词；只有 Web 文件管理和 `sessionId + fileId`。
- **没有**把整个 `sessionN/` 交给 Codex 任务执行器；`sessionN/` 属可信 Worker，`workspace/` 才是工具沙盒目标。
- **没有**隐藏的 `log.md` 原生回显自动切换；用户左上角手动切「原生回显 / 日志回显」。
- **没有**强制 workspace 文件先经过 shared 才可下载；workspace 直接管理/下载，shared 是对话消息附件与交付物、普通成员不可编辑。
- **没有**单数 `skill/`、误写 `sills/`、`outbox/`、`custom/`；使用 `skills/`、`rules/` 及完整已确认分类目录。
- **没有**会话 Fork、接管外部 CLI 旧会话、不同成员共同控制一个会话、普通成员 Shell/SSH、原生 Agents API。
- **没有**全部模式禁止项目执行的错误理解：安全编辑禁直接/解释执行；受控执行允许 Codex 原生沙盒内编译、运行和测试，但不能越界。
- **没有**强制额外 Docker/Podman/VM；首版按用户确认 S09 采用 Codex 原生 bwrap/seccomp，环境不满足就停在安全验证门槛。
- **没有**候选开源底座未定的历史悬案：新决策已经明确**从零开发，Node.js 后端、Vue 3 前端、统一 Codex 风格**。
- **没有**可自动升级/可修改的 Codex 官方内部组件：锁版本、导出 Schema、官方接口集成、隔离测试、升级失败回滚；禁止直接修补官方实现。

### 19.3 未来项目根 `AGENTS.md` 的必含指令（示例，可直接采用）

以下仅为之后正式代码仓库的**开发约束模板**，不是在当前文档阶段擅自覆盖用户现有的 AGENTS.md：

```markdown
# OpenHarnessWeb Development Invariants

1. Read docs/requirements/OpenHarnessWeb-Requirements-Architecture-v1.0.md.
2. Before changing Codex integration, read docs/compat/codex/README.md,
   baseline.json, security-invariants.md, rpc-allowlist.md and schema diff.
3. NEVER modify, patch, replace or delete OpenAI Codex official binaries,
   CODEX_HOME auth, native thread JSONL, internal state or sandbox code.
4. Integrate official Codex only via documented App Server/config interfaces.
5. NEVER expose arbitrary App Server RPC, thread/shellCommand, full access,
   externalSandbox or account/logout to ordinary Web users.
6. Treat all user files, rules, skills, prompts and tools as untrusted.
7. A workspace cwd is not a same-UID session security boundary.
8. Maintain versioned schema fixtures, deny-by-default approvals and
   cross-session negative tests. If any security gate fails, stop and report.
9. Preserve workspace files and original Codex data on upgrade and rollback.
10. Update compatibility records and tests whenever CodexAdapter changes.
```

正式开发时必须把上面的 **AGENTS.md + 兼容基线目录作为同一个 Git 版本控制范围**，使后续换模型、换会话、换开发者也能持续继承规则。脚本可以采集基线及生成差异，但不得让脚本自行修改官方认证文件或重写原生历史。

---

**文档交付状态：** 此文件已汇总已确认需求、固定技术选型、目录结构、协议/数据流、完整首版验收与官方组件保护红线。安全隔离和 Codex 版本基线必须在真实部署环境执行专项验证；在验证完成前，不得把相关设计文字写成已实现的安全保证。**正式开发计划的分阶段拆分须在用户审核本规范后进行。**






