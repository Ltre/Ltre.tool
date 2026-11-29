# 基于 QA-261129.md 所有需求点核对 step1



我已完整检查你上传的 QA-261129.md。

文件共 3,705 行，包含 12 轮问答。其中有不少早期方案在后续讨论中被你明确修改或否决。

下面先给出一份需求与技术决策核对清单（V0.1）。

这份清单遵循四个原则：
1. 以你的最新明确要求为准，不让早期方案覆盖后来的决定。
2. 区分你的需求和此前助手提出、但尚未得到你确认的建议。
3. 被否决或替换的方案单独保留，防止以后又被误用。
4. 技术上尚未验证的事项明确标注，不把“理论可行”写成“已经解决”。
本轮只整理和核对，不编写最终需求方案，也不开始开发。

一、首先核对：目前已经明确的核心架构
下面这些是我从整份 QA 记录中提取出的最高优先级约束。
编号	项目	当前有效结论	状态
A01	系统定位	家庭内部使用的多用户 AI Harness Web 工作平台	已明确
A02	第一阶段	只支持 Codex CLI / Codex App Server	已明确
A03	未来扩展	架构预留其他 Harness 的适配能力	已明确
A04	Agents API	不采用 Agents API	已排除
A05	中央电脑	Linux 命令行环境，承担所有 Codex 运行任务	已明确
A06	使用终端	家庭成员通过浏览器操作，不依赖本地 Codex CLI	已明确
A07	codex --remote	Web 客户端不采用该方式	已排除
A08	身份关系	Web 用户默认一对一绑定独立 Linux 用户	已明确
A09	Codex 身份	每个 Linux 用户拥有独立的 Codex 登录状态	已明确
A10	多会话	一个 Linux 用户可以同时拥有和运行多个会话	已明确
A11	文件传输	用户所有上传、下载和文件操作入口都经过 Web	已明确
A12	本地同步	取消手机、其他电脑与中央电脑之间的会话目录同步	已取消
A13	附件机制	Web 上传文件与提示词通过 sessionId + fileId 关联	已明确
A14	实时回显	以 Codex App Server 增量事件为主要来源	已明确
A15	日志兜底	log.md 作为增量展示的降级来源之一	已明确
A16	沙盒目录	任务执行沙盒限定为 sessionN/workspace/	已明确
A17	会话 Worker	专属 Worker 可以管理对应 sessionN 目录	已明确
A18	代码执行	禁止工作区中的内容被当作程序执行	目标已明确，技术待验证
A19	完全访问	Web 不提供完全访问模式，并须在后端强制禁止	已明确
A20	安全隔离	不同 Linux 用户、同一 UID 下不同会话都不能越界	已明确
A21	API 注册	家庭自用本地 App Server 方案不需要另行申请 OpenAI API Key 或开发者 API 权限	已确认

特别强调：A16、A17、A18 是最后一轮讨论中最重要的修改，后续需求文档必须严格采用。

二、项目目标与使用场景
2.1 产品目标
B01. 在家里部署一台性能较好的 Linux 中央电脑。

B02. 由中央电脑负责运行 Codex CLI、Codex App Server、任务执行器、文件处理服务等。

B03. 其他房间的家庭成员无需购买高配置电脑。

B04. 普通电脑只需要浏览器即可使用。

B05. 手机也可以通过 Web 操作平台，但不再有本地会话同步目录。

B06. 家庭成员可以同时使用中央电脑，各自运行多个 Codex 会话。

B07. 会话再长、并发再多，也应尽量避免浏览器端发生原生客户端那样的卡顿、内存占用过高或崩溃。

B08. 用户体验应尽可能接近 Codex 原生客户端，而不是仅提供简化的 AI 聊天。

B09. 管理员可以针对不同家庭成员配置不同权限。

B10. 家庭成员即使向 Codex 发送危险请求，也不能因此破坏中央电脑或其他成员的数据。

B11. 系统不应专门写死“爷爷模式”“奶奶模式”，应使用通用的角色与权限体系。

B12. 将来可以给家庭之外的其他用户创建受限账号，但当前使用场景仍是家庭内部自用。
2.2 中央电脑的硬件定位
QA 中还讨论过硬件需求：
- Codex 使用云端模型，模型推理主要不在中央电脑上完成。
- 中央电脑承担的是 Codex 进程、文件处理、代码操作、多会话协调及可能的编译测试等。
- 如果不运行本地大模型，应优先关注 CPU、内存、NVMe SSD、网络稳定性。
- 不必单纯为了 Codex CLI 购买昂贵 GPU。
- 平台应通过资源配额防止某个用户占满中央电脑。
以上属于已经讨论过的部署建议，还不是最终硬件配置要求。

三、Web 账号、Linux 用户与 Codex 账号
这是整个平台的基础。
3.1 三层身份必须分开
身份	举例	管理者
Web 平台账号	grandpa	Web 平台
Linux 系统账号	UID 1003	Linux
Codex / ChatGPT 账号	爷爷自己的 OpenAI 账号	Codex 认证机制

C01. 这三种身份不能混为一谈。

C02. Web 用户默认绑定一个固定 Linux UID。

C03. 每个 Linux 用户运行自己身份下的 Codex。

C04. 每个 Linux 用户持有自己独立的：
- HOME
- CODEX_HOME
- 认证凭据
- Codex 配置
- 历史会话
- 运行状态
C05. 不同家庭成员不能共享 Codex 登录文件。

C06. Web 用户不能任意提交 Linux 用户名或 UID，然后让后台以那个身份启动 Codex。

C07. 用户登录 Web 后，后台依据管理员预设的映射找到对应 Linux UID。

C08. Web 用户不需要知道 Linux 账号密码。

C09. 可以禁止普通家庭成员直接通过 SSH 登录中央电脑，只保留 Web 入口。

最后这一项是此前的建议，尚未由你明确确认是否必须禁止 SSH。
3.2 Web 后台创建用户
管理员应能够：

C10. 创建 Web 平台账号。

C11. 为新 Web 账号创建对应 Linux 用户。

C12. 或者绑定一个已经存在的 Linux 用户。

C13. 初始化 Linux 用户主目录。

C14. 初始化 Codex 运行环境。

C15. 初始化对应的配置、认证状态目录及会话根目录。

C16. 为该用户设置 Linux 文件权限和其他系统权限。

C17. 设置该用户的 Web 角色和功能权限。

C18. 设置 CPU、内存、磁盘、并发数等资源限制。

C19. 可以启动、停止、重启该用户对应的 Codex 服务和 Worker。

C20. 能查看用户实例的运行状态。

C21. 可以停用用户。
3.3 Codex 安装方式
最初你提出每个 Linux 用户下分别安装 Codex CLI。

后续讨论给出的优化建议是：
- Codex 程序由管理员统一安装、统一升级；
- 各 Linux 用户共享同一个可执行程序；
- 各用户独立保存登录状态、配置和会话。
这属于技术实现建议，不影响你要求的“实例及账号相互独立”。

我建议保留这项优化，但不把“每个用户必须安装单独一份 Codex 程序”列为硬要求。

四、Web 引导 Codex 账号登录
这部分在 QA 中讨论得比较充分。
4.1 首次登录流程
D01. 用户登录自己的 Web 平台账号。

D02. 平台找到绑定的 Linux 用户。

D03. 后台以该 Linux UID 启动或连接 Codex App Server。

D04. 检查 Codex 是否已有有效登录状态。

D05. 如果未登录，Web 显示 Codex 账号连接页面。

D06. 通过 App Server 请求设备码登录。

相关接口：
account/login/start


使用：
chatgptDeviceCode


D07. Web 显示 OpenAI 官方验证网址和一次性设备码。

D08. 用户通过浏览器完成 OpenAI 官方授权。

D09. Web 不要求用户将 OpenAI 密码输入你的平台。

D10. 后台接收登录完成通知。
account/login/completed
account/updated


D11. 登录成功后自动进入该用户的会话页面。
4.2 登录状态管理
D12. 平台能检查当前 Codex 登录状态。

D13. 能显示关联的 Codex 账号。

D14. 登录凭据应由 Codex 自己保存并按其机制刷新。

D15. Web 重新登录不意味着每次都要重新进行 OpenAI 设备授权。

D16. 中央电脑重启后，已有有效登录状态应尽可能继续使用。

D17. 不能保证登录态永久有效，也不能承诺固定保持多少天。

D18. 登录失效时应重新引导认证。

D19. 支持取消登录流程。

D20. 支持用户主动注销 Codex 账号。

D21. 管理员授权后，可以重新绑定 Codex 账号。

D22. 设备码登录是否可用，取决于目标账号、Codex 版本及相关账号设置。

D23. 如果设备码登录不可用，应研究官方支持的其他登录流程。
4.3 不需要注册 OpenAI API
根据已经确定的方案：
- 不需要额外申请 API Key。
- 不需要创建 OpenAI API Project。
- 不需要自己注册 OAuth Client ID。
- 不需要通过 Agents API。
- 不需要为每个家庭成员申请开发者 API 权限。
- 不需要把 OpenAI 登录密码存进 Web 平台。
但每位家庭成员仍需拥有自身可使用 Codex 的 ChatGPT 账号和相应额度。

五、App Server 客户端身份标识
QA 已讨论以下建议：
{
  "clientInfo": {
    "name": "ltre_family_codex_web",
    "title": "Ltre Family Codex Web",
    "version": "0.1.0"
  }
}


整理出的要点：

E01. clientInfo.name 应稳定且可识别。

E02. 建议使用 ltre_family_codex_web。

E03. 所有家庭成员使用同一个客户端名称。

E04. 不应将 Linux 用户名、邮箱、验证码等放入客户端标识。

E05. 不应冒用官方客户端名称。

E06. 平台升级时更新版本号，不需要每次修改 name。

E07. 该标识不是 API Key、OAuth Client ID 或官方分配的应用 ID。

E08. 文档中关于向 OpenAI 登记已知客户端的说明，主要针对企业集成。

E09. 目前家庭自用场景不需要为此专门申请企业客户端登记。

E10. 如果以后变成商业托管服务，应重新核对官方认证和服务条款。

状态： 这是此前给出的推荐值，你尚未正式确认项目名称和客户端名称。

六、Web 客户端功能完整清单
你要求的不是只读日志查看器，而是尽可能接近 Codex 原生客户端。
6.1 会话管理
F01. 查看当前用户的会话列表。

F02. 创建新会话。

F03. 打开已有会话。

F04. 恢复历史会话。

F05. 查看聊天历史。

F06. 查看会话运行状态。

F07. 显示空闲、执行中、等待审批、已完成、失败、中断等状态。

F08. 同一个用户可以同时运行多个会话。

F09. 不同 Web 页面可以观察同一个会话。

F10. 页面刷新或断线后，能重新进入原会话。

F11. 切换会话时不能串号、串消息或串文件。

此前还讨论过以下可选增强功能：
- 会话重命名。
- 会话分组。
- 会话置顶。
- 历史分叉。
- 归档。
- 取消归档。
- 删除。
- 手动上下文压缩。
- 设置或管理会话目标。
- 代码审查。
- 会话回退。
这些功能属于已识别的候选能力，不代表你已要求第一版全部实现。
6.2 模型与推理强度
F12. Web 可以选择模型。

F13. Web 可以选择推理强度。

F14. 模型选项根据当前 Linux 用户对应的 Codex 账号动态获取。

F15. 推理强度选项根据所选模型支持的能力动态显示。

F16. 不应硬编码固定的模型名称及推理强度列表。

F17. 如果模型不可用或切换失败，应显示具体错误。

F18. 用户能选择的模型和执行策略，还需要经过 Web 管理员权限过滤。
6.3 消息发送和任务控制
F19. 发送普通文字消息。

F20. 发送带附件的消息。

F21. 在任务空闲时开始新一轮执行。

F22. 在任务进行中追加提示词。

F23. 中断正在执行的任务。

F24. 能处理错误、超时、任务取消。

F25. 同一个会话的多个操作应有明确顺序，避免竞态。

F26. 对正在执行的任务追加消息，和排队等待下一轮任务，应在交互语义上区分。

其中，是否专门提供一个可见的“任务队列”界面，仍属于待确认功能。
6.4 实时显示
F27. 逐段显示回答文本。

F28. 显示 Codex 对外提供的推理摘要。

F29. 显示任务计划以及计划更新。

F30. 显示工具调用。

F31. 显示工具调用状态。

F32. 显示命令执行输出。

F33. 显示文件变更。

F34. 显示代码 Diff。

F35. 显示执行错误。

F36. 显示任务完成、中断或失败。

F37. 可展示 Token 使用情况及账号额度信息。

F38. 流式更新不应导致整个聊天页面反复刷新。

F39. 后台输出很长时，Web 仍应保持可操作。
6.5 Web 审批
F40. Codex 请求权限时，在 Web 端显示审批卡片。

F41. 显示请求执行的具体操作。

F42. 显示工作目录。

F43. 显示申请理由。

F44. 支持本次允许。

F45. 支持拒绝。

F46. 支持取消。

F47. 可以评估是否支持“本会话允许”。

F48. 对额外文件权限、网络权限等申请，应区分审批类型。

F49. 用户审批不能突破管理员已经设置的权限上限。

F50. 用户不能通过审批关闭系统强制沙盒。

F51. 一个审批请求只能产生一个最终有效决定。

F52. 需要处理审批超时。

F53. 需要处理等待审批期间 Web 断线的情况。

F54. 用户是否有权审批某一类操作，应由 Web 服务端验证。

F55. 不允许浏览器直接向 App Server 发送未经授权的审批响应。
6.6 在线文件预览
你明确提出需要在网页打开 Codex 回显中引用的可视文件。

整理后的类型包括：
类型	功能
TXT	纯文本查看
Markdown	富文本预览及源码查看
JSON、YAML、XML	结构化文本查看
CSV	表格查看
JS、TS、Go、Python 等	代码查看和语法高亮
PNG、JPG、WebP、GIF	图片预览和缩放
SVG	安全预览及源码查看
PDF	在线阅读
DOCX	在线预览或服务端转换
XLSX	表格预览
PPTX	文档预览或转换
HTML	隔离预览
音频	浏览器可支持时播放
视频	浏览器可支持时播放
ZIP	查看压缩包目录内容

还讨论过：

F56. Codex 回答中出现文件引用时，Web 可以将其显示为可点击资源。

F57. 点击后根据文件类型选择预览器。

F58. 可以显示文件大小、类型等元数据。

F59. 可以下载有权访问的文件。

F60. 预览需要鉴权。

F61. 预览 HTML 和 SVG 时必须阻止恶意脚本利用 Web 主站权限。

F62. 不能把 Codex 输出中的任意绝对路径直接转换成可访问的下载地址。

F63. 后端必须验证文件确实属于当前用户、当前会话且处于允许公开的范围。

这里有一项需要结合最后的文件策略重新确认：
“能预览文件”不等于“允许 Web 用户直接浏览服务器所有会话目录”。

你的最新要求是：大部分内部目录不得向 Web 用户开放直接文件管理权限。

所以应采用受控文件引用、预览和下载机制。
6.7 长会话性能
此前明确讨论过：

F64. 消息虚拟滚动。

F65. 历史消息分页加载。

F66. 大量工具输出默认折叠、按需展开。

F67. 流式内容增量渲染。

F68. 大型文件按需读取。

F69. 切换会话时释放无用的前端资源。

F70. 不一次性将完整历史会话或全部日志加载进浏览器内存。

F71. 考虑持续运行数天、产生大量工具输出的会话。

这部分直接对应你最初提到的“普通电脑运行多个长会话容易卡死”的问题。

七、会话目录：以最新结构为准
这是整份 QA 记录中修改最多的部分之一。
7.1 最新确定的沙盒根目录
你最后明确指定：
/home/{用户名}/codex/session{N}/workspace/


例如：
/home/alice/codex/session1/workspace/


这里有两层边界：

第一层：会话目录
/home/alice/codex/session1/


由该会话的可信 Worker 管理。

第二层：任务工作区
/home/alice/codex/session1/workspace/


是 Codex 任务执行器允许访问和修改的核心业务区域。

不能再把整个 session1/ 当成 Codex 执行器的可读写沙盒。
7.2 目录用途汇总
下面综合了整份记录中出现过的目录。

注意：不是说这些目录现在都已经确定必须创建。我把它们分成了三类。
目录或文件	用途	当前状态
workspace/	Codex 任务工作区	已明确
inbox/	Web 上传文件的临时接收区	已明确
rules/	用户提交的规则	已明确
skill/	用户提交的技能	已明确，命名待统一
shared/	经授权允许 Web 下载的文件	已明确
log.md	人类可阅读的 Markdown 会话记录	已明确
events/	原始结构化事件与恢复记录	已建议保留
meta.json	会话基础元数据	候选
state/	会话状态和采集断点	候选
artifacts/	内部任务产物	候选
changes/	文件变更和补丁	候选
commands/	命令、输出和退出码	候选
images/	图片文件分类	候选
audio/	音频文件分类	候选
videos/	视频文件分类	候选
documents/	文档及表格分类	候选
outbox/	早期提出的成果目录	已被 shared 方案替代或需合并
custom/	早期提出的用户自由目录	不再允许直接同步或自由访问
AGENTS.md	Codex 行为指导文件	放置位置待确认

有两个命名差异需要保留：
1. 你最初使用的是 skill/，最后一轮助手举例时写成了 skills/。
2. 你早期使用的是 /home/{用户}/mydir/codex/，最后明确指定的沙盒路径则是 /home/{用户}/codex/。
我在本清单中以最后一次由你明确给出的路径为准，但建议最终需求前把这两处统一。

八、文件上传、下载和附件机制
8.1 文件上传
最新有效需求：

G01. 用户通过 Web 上传文件。

G02. 支持拖放上传。

G03. 上传操作必须绑定当前会话。

G04. 上传文件先进入 inbox/ 临时保存。

G05. 文件接收完成后才可以被后续业务使用。

G06. 后端应检查上传是否完整。

G07. 需要验证文件大小。

G08. 需要检查文件类型。

G09. 需要验证用户上传配额。

G10. 可以使用 SHA-256 等方式检查完整性。

G11. 上传过程中使用临时文件，成功后再原子地转入有效状态。

G12. 用户不能通过上传接口指定服务器上的任意目标绝对路径。

G13. 上传文件不应直接获得执行权限。

G14. 文件上传与实际启用应分开处理。
8.2 上传后的文件分类
G15. 如果是普通文件，按当前任务需要提供给 Codex。

G16. 如果是 Rule，分类到规则管理流程。

G17. 如果是 Skill，分类到技能管理流程。

G18. 如果是压缩包，根据任务要求进入工作区解压流程。

G19. 是否启用 Rule 或 Skill，要结合用户提示词表达的意图。

G20. 仅凭用户提示词，不能绕过平台对规则或技能的审核。

G21. 提交 Skill 不意味着该 Skill 自动拥有更高执行权限。

G22. 提交 Rule 不意味着它能覆盖管理员强制安全规则。
8.3 附件与消息关联
你最后明确否决了旧方案：
上传文件后，平台自动生成“文件位于某路径”的提示词，再让用户复制粘贴。

最新方案为：

G23. 上传成功后生成 fileId。

G24. fileId 与 sessionId 关联。

G25. 用户在 Web 中发送消息时，可以附带一个或多个文件。

G26. 附件作为消息的一部分提交。

G27. Web 可以显示附件名称、类型和状态。

G28. 用户无需知道中央电脑的实际文件路径。

G29. 用户无需复制文件路径到 CLI。

G30. 后台负责把附件映射成 Codex 能理解的输入或受控读取工具。

G31. 附件 ID 不应成为越权读取其他用户文件的手段。

候选元数据字段：
sessionId
fileId
ownerUserId
originalFilename
mimeType
size
storageLocation
uploadStatus
scanStatus
attachmentPolicy


以上字段来自最后一轮建议。
8.4 不同文件类型的处理
已讨论的处理路线：
- 图片：适配 Codex 支持的图像输入。
- 文本和 Markdown：校验编码、大小并提供文本内容。
- PDF：解析文本或提供受控预览。
- DOCX：通过可信服务解析或转换。
- XLSX：解析表格内容。
- PPTX：通过转换或专用预览组件处理。
- ZIP：经校验后解压。
- 代码项目：放入授权工作区供 Codex 修改。
- Skill：走技能审核与启用流程。
- Rule：走规则审核与启用流程。
技术边界： sessionId + fileId 属于我们平台自己的附件机制，不能直接假定 Codex App Server 原生有完整的通用文件上传 API。
8.5 ZIP 文件处理
你给出的典型操作是：
上传一个 ZIP → 解压到任务工作区 → 根据后续 Prompt 任意修改其中的文件。

据此整理：

G32. 支持 ZIP 上传。

G33. 支持要求将 ZIP 解压到当前会话 workspace/。

G34. 解压应由可信 Worker 完成。

G35. 不能让 ZIP 任意写入工作区之外。

G36. 防止 ../ 路径穿越。

G37. 防止绝对路径写入。

G38. 检查危险符号链接。

G39. 处理硬链接及其他可能越界的文件结构。

G40. 防止 ZIP bomb。

G41. 限制解压文件数量。

G42. 限制解压后总大小。

G43. 限制目录嵌套深度。

G44. 清理不合适的文件权限。

G45. 在临时隔离位置完成检查，再交付到工作区。

G46. 解压后的文件允许 Codex 根据用户指令进行创建、修改、删除等工作区内部操作。

G47. 这些文件不能因为进入工作区就获得程序执行权限。
8.6 文件下载
G48. Web 只通过受控下载接口向用户提供文件。

G49. shared/ 是下发文件的授权目录。

G50. 内部任务产物可以在确认后由 Worker 导出至 shared/。

G51. 用户要求把特定任务成果保存到指定位置时，必须限制在平台允许的目录范围内。

G52. 用户不能请求下载任意 Linux 路径。

G53. 下载接口使用会话 ID、文件 ID 等内部标识鉴权。

G54. 需要防止符号链接、路径穿越和路径检查后的替换攻击。

G55. 大文件应支持流式传输，避免全部载入 Web 进程内存。

这里还有一个未定细节：

shared/ 是唯一允许下载的区域，还是也允许对 workspace/ 中选中的文件发起“申请导出”？

根据你的描述，我建议选择第二种交互、第一种安全规则：
用户在 Web 选择工作区产物申请导出 → Worker 将获准文件放入 shared/ → 通过 shared/ 下载。


九、Rules、Skills、AGENTS.md 和 MCP
9.1 Rules
H01. 每会话有自己的 rules/。

H02. 用户可以通过 Web 上传规则文件。

H03. 上传后不应自动等同于已经在 Codex 中生效。

H04. 是否使用该规则，要结合用户要求。

H05. 应区分管理员强制规则、用户可修改规则、普通参考规则。

H06. 用户规则不能覆盖管理员安全边界。

H07. 平台应记录当前已启用的规则及版本。

H08. 对运行中的会话更新规则，不能承诺立即生效；可能要等下一轮任务或显式重载。
9.2 Skills
H09. 每会话有自己的 Skill 存放区域。

H10. 用户可以上传技能文件。

H11. 系统需要识别技能文件结构。

H12. 技能上传与技能启用分开。

H13. 技能启用需要符合管理员规定的权限。

H14. 包含脚本、外部命令或其他执行能力的 Skill 必须额外检查。

H15. 即使用户通过提示词要求启用恶意 Skill，也不能突破安全限制。

H16. Web 应显示已启用的技能及其版本。

H17. 应考虑技能发现、注册、启用、禁用和更新通知。

H18. 用户自定义的 skill/ 目录不等同于 Codex 原生技能发现位置，需要后台适配。
9.3 AGENTS.md
此前讨论的用途包括：
- 描述工作区规范。
- 指导产物保存位置。
- 设置回答语言偏好。
- 说明文件操作约定。
- 引导 Codex 使用授权附件。
- 规定输出格式。
但：

H19. AGENTS.md 是行为指导，不是操作系统安全边界。

H20. 不能靠它阻止读取其他会话。

H21. 不能靠它阻止危险程序运行。

H22. 用户可编辑的指令不能覆盖管理员强制策略。
9.4 MCP
QA 中提出过的候选受控工具：
list_session_files
read_uploaded_document
save_artifact
convert_document
request_file_from_user


最后一轮还提出：
- 通过内部附件 ID 读取文件；
- 在平台后端鉴权；
- 限制读取大小；
- 进行格式转换；
- 将通用文件工具与具体 Harness 解耦。
状态： 这些是值得保留的设计方向，但尚未确定最终 MCP 工具清单。

十、日志、事件采集、审计和实时回放
10.1 数据来源优先级
最终顺序为：
1. Codex App Server 实时事件。
2. 持久化的结构化事件及 Codex 原生历史。
3. log.md 降级展示。
不再把 log.md 的文件变化监听作为主要实时聊天数据源。
10.2 log.md 保存内容
I01. 用户消息。

I02. Codex 回答。

I03. Markdown 富文本。

I04. 可见的推理摘要。

I05. 计划和计划变化。

I06. 工具调用。

I07. 工具执行结果。

I08. 命令及执行状态。

I09. 标准输出。

I10. 标准错误输出。

I11. 退出码。

I12. 文件修改记录。

I13. 文件差异。

I14. 附件引用。

I15. 执行错误。

I16. 任务中断。

I17. 重试相关事件。

I18. 上下文压缩事件。

I19. 任务完成状态。

I20. 有条件地记录其他可观察事件。

这里必须保留技术边界：
不能保证取得模型完整、未经省略的内部思考过程。

因此 log.md 应定义为：

Codex 对外提供的完整可观察会话记录。
10.3 原始事件
I21. 保留原始结构化事件。

I22. 记录事件所属会话。

I23. 保留事件顺序。

I24. 保留时间信息。

I25. 保存采集进度或断点。

I26. 支持断线补传。

I27. 支持去重。

I28. 避免最终完成事件与此前流式增量重复追加内容。

I29. 支持从事件重新生成 Markdown 记录。

I30. 支持从事件还原 Web 时间线。
10.4 实时传输
I31. Web 可以使用 WebSocket 或 SSE。

I32. 当前用户只接收有权访问的会话事件。

I33. 多个浏览器可以同时订阅同一会话。

I34. 用户刷新页面后能继续接收最新事件。

I35. 浏览器断线后能补齐遗漏事件。

I36. 平台后端重启后能恢复会话与日志状态。

I37. Codex App Server 重启后应尽可能恢复原线程。

I38. Web 不应反复完整读取 log.md 进行实时刷新。

I39. 当结构化事件恢复暂时不可用时，可以用 log.md 已记录部分进行降级展示。

I40. 必须认识到 log.md 若由同一事件源生成，事件源停止时它也不会产生新的内容。
10.5 日志容量与归档
此前还提出：
- 日志轮转。
- 磁盘配额。
- 任务产物索引。
- 文件修改清单。
- 文件版本历史。
- 防止复制整个大项目造成重复数据。
- 不把每个工作区中完全没变化的文件无条件重复归档。
状态： 属于应纳入正式设计评估的建议，保留策略和存储上限尚未定稿。

十一、安全权限体系
这是整个项目最重要的部分。
11.1 三层基本权限
权限层	控制对象
Linux 用户权限	用户身份本身能访问什么
会话执行沙盒	当前任务能看到、修改、执行什么
Web 权限	当前登录用户可以请求哪些业务操作

核心原则：

J01. 实际权限必须受到所有相关边界的共同限制。

J02. Web 用户不能借由提示词扩大权限。

J03. Web 用户不能借由审批扩大权限。

J04. Codex 不能自行关闭强制安全机制。

J05. 同一 Linux UID 下的不同会话也要强隔离。

J06. 任务执行器不能读取其他 Linux 用户的私有数据。

J07. 任务执行器不能读取当前用户的其他会话。

J08. 任务执行器不能读取 Codex 登录凭据。

J09. 任务执行器不能修改系统配置。

J10. 任务执行器不能获取 root 权限。

J11. 任务执行器不能利用特权 Socket 间接越权。

J12. 文件系统隔离必须由 Linux 或可信执行环境强制落实。
11.2 Linux UID 权限
QA 已讨论：

普通进程默认受启动它的有效 UID、GID、附加组及其他系统安全属性约束。

但需要特别防范：
- sudo。
- SetUID 程序。
- 高权限 Linux capabilities。
- Docker 管理组等高权限组。
- 特权 Unix Socket。
- 其他高权限代理服务。
- 不合理的目录所有权或 ACL。
另外：

普通 Linux 用户不等于只能读取自己的 HOME。

因此不能仅靠“用 grandpa UID 启动 Codex”就证明会话边界成立。
11.3 工作区范围
J13. 每个会话的业务沙盒严格绑定：
/home/{用户名}/codex/session{N}/workspace/


J14. sessionN 下其他内部目录默认不能直接暴露给不可信任务执行进程。

J15. 不同 session 的目录应从任务执行器的文件系统视图中隔离。

J16. 必要的系统运行库可以按需只读提供。

J17. 临时目录应按会话隔离。

J18. 默认限制任务执行过程的网络访问。

J19. 防止符号链接和路径穿越绕过沙盒。

J20. 防止通过共享 Socket、设备节点等越界。
11.4 禁止工作区内容被执行
这是你的明确要求：

J21. 工作区内容可以被分析。

J22. 工作区内容可以被修改。

J23. 工作区内容可以被创建和删除。

J24. 工作区中的内容不能被当成程序执行。

此前讨论过：
noexec,nodev,nosuid


但已明确：

J25. noexec 不能单独满足 J24。

J26. 必须考虑解释器间接执行：
python3 workspace/a.py
bash workspace/b.sh
node workspace/c.js


J27. 必须考虑 Codex 自带工具的其他执行路径。

J28. 必须考虑 MCP 工具及外部工具。

J29. 不能把 PreToolUse Hook 作为唯一保证。

J30. 如果不能证明执行被有效禁止，就不能声称已经满足安全要求。
这里有一个尚未决定的问题
上一轮助手建议：
- 安全编辑模式；
- 管理员可开启的受控执行模式。
但你没有正式确认这两个模式。

而且，你此前明确纠正过：不能因为爷爷奶奶年纪大，就把他们限制成只能聊天的简化 AI 用户。

所以本次整理不能擅自写成：
爷爷奶奶永久禁止一切 Shell 操作。

你的真正要求是：
功能权限按用户授权灵活配置，但工作区内容不得被当作程序执行。

至于是否允许执行工作区外的可信系统程序、是否允许另建隔离测试环境，仍需要专项讨论。
11.5 完全访问模式
J31. Web 不提供完全访问选项。

J32. Web 后端不允许提交完全访问策略。

J33. 管理员层的 Codex 配置也应限制可选沙盒模式。

J34. 不允许通过其他 App Server RPC 参数绕开限制。

J35. 不允许通过审批把权限提升到完全访问。

J36. 不允许通过修改用户配置取消管理员的强制限制。

QA 中提到的候选技术包括：
- Codex 传统沙盒模式。
- Permission Profiles。
- requirements.toml。
- allowed_sandbox_modes。
- allowed_permission_profiles。
这些配置的实际支持情况需要针对部署版本验证。
11.6 高危接口
此前明确指出，不得把整个 App Server RPC 接口直接暴露给浏览器。

尤其要控制：
thread/shellCommand
process/spawn
command/exec
fs/*
config/value/write
config/batchWrite
thread/inject_items
plugin/install
account/logout


对应原则：

J37. Web 应采用业务 API 白名单。

J38. 不能直接开放任意 JSON-RPC 转发。

J39. 普通用户不能通过 Web 修改管理员安全配置。

J40. 实验性能力默认不开启，确有必要时单独评估。

J41. 高危工具要由平台决定是否开放，不由前端按钮是否可见来决定。
11.7 Hooks
此前讨论过 Codex 的：
SessionStart
SessionEnd
UserPromptSubmit
PreToolUse
PostToolUse
PermissionRequest
PreCompact
PostCompact
SubagentStart
SubagentStop
Stop
Interrupt


候选用途：
- 记录审计。
- 检查危险命令。
- 在工具执行前拒绝部分操作。
- 注入额外上下文。
- 整理任务产物。
- 跟踪会话生命周期。
但最终结论是：

J42. Hook 可以用于辅助防护。

J43. Hook 不能替代 Linux 强制隔离。

J44. 不能假定所有执行路径都必然经过同一个 Hook。

J45. 即使 Hook 失败，也不允许系统安全边界失效。

十二、Web 前台、特权后台、Worker 的职责
你曾提出：
Web 后台以 root 运行，Web 前台使用独立的低权限 UID。

后续讨论进一步细化为：
组件	建议身份	权限
Web 网关	websvc 等独立低权限账号	不直接读写成员 HOME
特权 Broker	root	仅执行固定的系统管理操作
用户 Worker	对应家庭成员 UID	处理该用户授权的业务
Codex App Server	对应家庭成员 UID	持有该用户自己的 Codex 状态
会话任务执行器	对应 UID 下进一步隔离	受限于当前工作区

其中：

K01. 不能让直接处理任意 HTTP 请求的完整 Web 服务长期拥有 root 权限。

K02. Web 前台不需要获得所有 Linux 用户 HOME 的读写权限。

K03. 不应在每创建一个 Web 用户后，就扩展 websvc 对该用户 HOME 的访问权限。

K04. 这种权限累积会使 Web 服务被攻破后的影响范围不断扩大。

K05. 文件传输应该通过可信 Worker 完成。

K06. Web 网关通过受控 IPC 与 Worker 通信。

K07. Unix Socket 是此前建议的本机通信方式。

K08. Worker 必须核验 Web 请求代表的真实用户身份。

K09. Worker 必须核验会话归属。

K10. Worker 必须核验具体操作权限。

K11. Worker 必须核验文件访问范围。

K12. Worker 可以通过 stdio 等本地方式管理对应 Codex App Server。
12.1 上传与下载的实际权限问题
上传：
浏览器
  → Web 网关
  → 对应 Linux 用户的 Worker
  → sessionN/inbox/


下载：
sessionN/shared/
  → 对应 Linux 用户的 Worker
  → Web 网关
  → 浏览器


K13. Web 网关无需直接打开用户 HOME 中的文件。

K14. 传输可以采用流式分块。

K15. Worker 负责创建最终文件并确保权限正确。
12.2 特权 Broker 的最小职责
此前建议的允许操作：
- 创建 Linux 用户。
- 绑定已有 Linux 用户。
- 初始化目录。
- 设置文件权限。
- 启停用户 Worker。
- 启停对应 Codex 服务。
- 设置资源限制。
- 配置管理员执行策略。
- 查询运行状态。
- 禁用用户。
K16. 不允许通过 Broker 执行来自 Web 的任意 Shell 字符串。

K17. 即使管理员页面需要系统管理能力，也应将管理页面与 root 特权进程分开。

十三、Linux Namespace、systemd 与 bwrap
13.1 外层与内层沙盒
此前讨论了三种方案：
方案	含义	状态
A	App Server 在用户环境中运行，任务命令进入独立沙盒	优先验证
B	整个 App Server 都进入每会话独立沙盒	备选
C	定制 Codex 执行层，平台接管文件和执行工具	安全要求无法满足时考虑

L01. 不能因为指定了 cwd=workspace，就认为整个 App Server 只能访问工作区。

L02. App Server 需要处理用户的 Codex 登录状态。

L03. 任务执行器不应读取 App Server 的认证凭据。

L04. 每会话独立隔离比仅按 Linux UID 隔离更严格。

L05. 外层 Namespace 与 Codex 内部 bwrap 必须兼容。

L06. 外层限制不能意外禁止内层必要的命名空间创建。

L07. 如果方案 A 无法证明所有任务执行路径都被约束，应研究其他方案。

L08. 不能为了方便而直接把 Codex 认证凭据挂载到不可信命令执行环境。
13.2 systemd 候选安全选项
QA 讨论过：
User=
Group=
NoNewPrivileges=yes
CapabilityBoundingSet=
ProtectSystem=strict
ReadWritePaths=
PrivateDevices=yes
MemoryMax=
TasksMax=
CPUQuota=


它们分别用于：
- 固定进程身份。
- 防止提权。
- 限制 Linux capabilities。
- 收紧系统文件访问。
- 限制可写目录。
- 隔离设备。
- 限制资源占用。
需要保留一个关键提醒：

ReadWritePaths 主要控制写入权限，不能直接等同于“其他目录完全不可读取”。
13.3 每会话 Mount Namespace
候选效果是让任务进程只看到：
/workspace/   # 当前会话工作区
/usr/         # 必要系统程序，只读
/lib/         # 必要运行库，只读
/tmp/         # 独立临时目录


而看不到：
- 其他 Linux 用户的 HOME。
- 当前用户的其他会话。
- 当前用户的 Codex 认证文件。
- 当前会话的 inbox/。
- 当前会话的 shared/。
- 未经授权的系统目录。
这是目标文件系统视图，具体实现还需要测试。

十四、运行环境预检与异常处理
你提供过真实故障案例：
sysctl -w user.max_user_namespaces=28633
unshare --user --map-root-user true


由此提出的功能：

M01. 平台需要 Linux 运行环境预检。

M02. 管理员部署时执行预检。

M03. 新建 Linux 用户后，以该用户身份再次预检。

M04. 在实际 systemd 限制下预检。

M05. 在实际 Namespace / bwrap 配置下预检。

M06. 使用实际安装的 Codex 版本预检。

检查项包括：
- Linux 内核版本。
- Codex 版本。
- bwrap 版本。
- user.max_user_namespaces。
- kernel.unprivileged_userns_clone。
- kernel.apparmor_restrict_unprivileged_userns。
- AppArmor。
- SELinux。
- seccomp。
- User Namespace。
- Mount Namespace。
- UID/GID 映射。
- 嵌套容器限制。
- HOME 权限。
- CODEX_HOME。
- 临时目录。
- 磁盘空间。
- inode。
- CPU、内存。
- PID 限制。
- 文件描述符限制。
- DNS。
- TLS。
- 代理。
- 证书。
- 系统时间。
M07. 某些发行版不存在的内核参数要标记为“不适用”，不能直接报错。

M08. 不应仅靠 unshare --user 成功来判定沙盒正常。

M09. 必须实际测试允许的文件读写。

M10. 必须实际测试不允许的文件读取。

M11. 必须测试网络隔离。

M12. 必须测试登录与模型请求。

M13. 必须测试实例重启及会话恢复。

M14. 不建议为修复 bwrap 而默认关闭全系统 AppArmor 等保护。

M15. sysctl -w 属于运行时修改，不应误认为已经永久生效。

M16. 如确需持久化内核参数，应经验证后使用系统配置方式。

M17. 沙盒初始化失败时，普通用户任务必须拒绝启动。

M18. 不能自动回退为完全访问。

M19. Web 应显示明确的环境错误和处理状态。

M20. 管理员可查看诊断结果。

十五、管理员权限与资源限制
已讨论的控制维度：

N01. 用户创建、禁用及绑定 Linux UID。

N02. 管理 Codex 实例运行状态。

N03. 分配可用功能。

N04. 设置是否允许执行指定类型的操作。

N05. 设置审批权限。

N06. 设置网络访问权限。

N07. 设置文件访问边界。

N08. 设置可用工具。

N09. 设置模型相关权限。

N10. 设置并发会话数量。

N11. 设置单次任务超时。

N12. 设置 CPU 配额。

N13. 设置内存配额。

N14. 设置磁盘配额。

N15. 设置文件上传大小限制。

N16. 设置任务数量限制。

N17. 设置进程数量等系统资源限制。

N18. 对高风险操作进行拒绝或进一步审批。

N19. 查询用户运行状态。

N20. 防止一个用户的异常影响其他人的会话。

关于是否要让管理员查看其他家庭成员的全部聊天内容，记录中有过管理建议，但没有看到你明确确定隐私边界。

所以该项应暂列待确认，而不默认管理员能无限制查看所有私人聊天。

十六、会话一致性与恢复
QA 多次提到了这一组容易遗漏的功能：

O01. Web 会话 ID 必须与 Codex 原生 threadId 建立映射。

O02. 不能假设 session1 就是原生 Codex threadId。

O03. 持久化会话状态与会话文件目录是两个不同的存储层。

O04. 应保证两者之间的对应关系。

O05. App Server 重启后，应尽可能恢复已有会话。

O06. Web 刷新后，应恢复历史和当前运行状态。

O07. 两个浏览器同时观看同一会话，显示应一致。

O08. 两个客户端同时操作同一会话时，需要队列或操作锁。

O09. 同一个审批请求不能被多个客户端重复决定。

O10. 中断与追加消息应避免竞态。

O11. 事件断线重放不能遗漏。

O12. 事件重放不能重复。

O13. 会话历史回退不等于磁盘文件自动回退。

O14. 若提供文件撤销，应额外实现版本或快照机制。

O15. 对于原生 CLI 已经在运行的旧会话，Web 能否完整接管，属于专项兼容性问题。

但你后期已经明确不提倡用户继续通过 CLI 操作，因此：

O15 应视为兼容性候选，而非第一阶段必需功能。

十七、未来其他 Harness 的扩展要求
你明确表示：
不仅用于 Codex，未来可能支持其他 Harness，但现在先实现 Codex。

对应整理：

P01. 项目整体命名不宜绑定 Codex。

P02. 核心代码不应直接依赖 Codex 特有的数据结构。

P03. Codex 专属逻辑放入适配器。

P04. Web 身份体系独立于 Harness。

P05. Linux 权限体系独立于 Harness。

P06. 文件上传下载独立于 Harness。

P07. 日志与事件存储独立于 Harness。

P08. 预览服务独立于 Harness。

P09. 审计和资源配额独立于 Harness。

P10. 不同 Harness 的模型、会话、事件和审批接口通过适配层转换。

P11. 不同 Harness 的能力可能不一致。

P12. 前端按适配器能力动态显示功能。

P13. 保留各 Harness 原始事件，不能只保存转换后的数据。

P14. 第一版只实现 Codex 适配器。

此前讨论的统一接口包括：
login
listSessions
createSession
resumeSession
listModels
sendMessage
streamEvents
respondToApproval
interrupt
getCapabilities


建议目录概念：
adapters/
└── codex/



十八、已经研究过的 API 与技术参考
这部分不是全部都要在第一版实现，而是防止后续技术方案遗漏已讨论的能力。
18.1 App Server 会话 API
thread/start
thread/list
thread/read
thread/resume
thread/turns/list
thread/items/list
thread/loaded/list
thread/name/set
thread/fork
thread/archive
thread/unarchive
thread/delete
thread/compact/start
thread/status/changed
thread/revert


还讨论了：
thread/goal/set
thread/goal/get
thread/goal/clear

threadSection/create
threadSection/list
threadSection/update
threadSection/delete

thread/section/move

thread/attachment/add
thread/attachment/list
thread/attachment/remove


其中 thread/attachment/* 不应被误认为通用文件上传 API。
18.2 消息与任务
turn/start
turn/steer
turn/interrupt
review/start


18.3 模型
model/list
modelProvider/capabilities/read
supportedReasoningEfforts
defaultReasoningEffort
collaborationMode/list


18.4 实时事件
turn/started
item/started
item/agentMessage/delta
item/reasoning/summaryTextDelta
item/reasoning/summaryPartAdded
item/reasoning/textDelta
item/commandExecution/outputDelta
turn/plan/updated
turn/diff/updated
thread/tokenUsage/updated
item/completed
turn/completed


讨论过的事件对象类型：
agentMessage
reasoning
commandExecution
fileChange
mcpToolCall
webSearch
imageView
collabToolCall
contextCompaction


18.5 审批
item/commandExecution/requestApproval
item/fileChange/requestApproval
item/permissions/requestApproval
mcpServer/elicitation/request
tool/requestUserInput


18.6 认证和用量
account/read
account/login/start
account/login/cancel
account/logout
account/updated
account/login/completed
account/rateLimits/read
account/usage/read
account/rateLimits/updated


18.7 文件相关接口
fs/readFile
fs/writeFile
fs/createDirectory
fs/getMetadata
fs/readDirectory
fs/remove
fs/copy
fs/watch
fs/unwatch
fs/changed


注意：这些接口不能不经权限校验直接向 Web 用户开放。
18.8 Skills
skills/list
skills/extraRoots/set
skills/config/write
skills/changed


18.9 其他已讨论技术
- Codex 原生会话 JSONL。
- codex exec --json。
- Codex SDK。
- App Server JSON-RPC。
- stdio。
- Unix Socket。
- 实验性 WebSocket 监听。
- WebSocket / SSE 浏览器消息推送。
- inotify。
- Linux UID/GID/ACL。
- Bubblewrap。
- Linux Namespace。
- systemd。
- seccomp。
- AppArmor。
- SELinux。
- Linux capabilities。
- cgroup。
- Codex Hooks。
- AGENTS.md。
- MCP。
- Permission Profiles。
- requirements.toml。
- PDF.js 等文件预览组件。
- 文件版本控制与快照。
这里列的是QA 中提过的接口和技术名录。其中一些接口存在版本差异或实验性限制，不能把这份记录当成最新官方 API 的有效性证明。

十九、开源项目研究结果
你已经要求按与你的需求匹配程度排序。

记录中形成的排序如下：
排名	项目	参考方向
1	wangru8080/codex-web	Web 与特权 Broker 分离、按 UID 启动 App Server
2	Raytto/codex-web	文件上传下载、持久化会话、产物和 Skills
3	yunhaoli24/codex-gateway	多用户远程环境、App Server 交互与文件预览
4	sjtrny/codex-web	浏览器设备码登录、原生 App Server 交互
5	lezi-fun/codex-webui	流式 UI、审批、Diff、RPC 白名单
6	Babinci/coding-webui	多 Harness、模型与强度、移动端体验
7	kzahel/yepanywhere	跨 Harness 与移动端远程使用
8	jmillpps/codex-manager	App Server 生命周期、事件流与审批队列

已讨论的结论：

Q01. 目前没有确认到能直接完整满足全部要求的项目。

Q02. wangru8080/codex-web 最值得参考多 UID 架构。

Q03. 其开源许可证尚未确认，不应直接假设可以合法复制改造。

Q04. Raytto/codex-web 已确认采用 MIT 许可证，适合作为可改造底座候选。

Q05. lezi-fun/codex-webui 值得借鉴 UI 与 RPC 安全设计。

Q06. 其他多 Harness 项目可用于未来适配器架构研究。

Q07. 身份隔离和执行沙盒不应直接假定现有 WebUI 已经安全实现。

Q08. 选型应以架构匹配度、安全性、许可证、可维护性为依据，而非单纯看 Star 数。

当前状态：只完成参考项目筛选，没有正式决定以哪个仓库作为开发底座。

二十、必须明确标记为“已否决或已替换”的早期方案
这一部分我单独列出，因为它最容易在编写最终需求时发生历史需求回退。
编号	早期方案	后续有效决定
X01	只做 Codex 日志监控	改为完整 Web 交互客户端
X02	Web 只读查看	改为允许发送消息、附件、审批和中断
X03	另一电脑使用 codex --remote	不采用，只用 Web
X04	家庭成员需要使用 CLI	不需要，也不提倡
X05	手机与中央电脑同步一整套会话目录	取消本地目录同步
X06	使用 Syncthing 等目录同步工具	随目录同步需求一并取消
X07	用户可以在手机同步目录中自由创建子目录	取消用户侧自由目录同步
X08	用户直接修改会话目录中的文件	改为通过受控 Web 文件服务操作
X09	上传后自动生成路径提示词	取消
X10	用户复制文件路径到 CLI	取消
X11	文件路径作为用户附件操作的核心标识	改为 sessionId + fileId
X12	以整个 sessionN/ 为 Codex 任务沙盒	改为只以 sessionN/workspace/ 为任务沙盒
X13	认为 noexec 足以阻止执行工作区内容	已明确不成立
X14	只用 Skill 负责记录全部会话内容	改为独立事件记录服务
X15	以 log.md 文件增量作为主要实时来源	改为 App Server 事件优先
X16	假定可以记录完整内部思维链	改为保存所有可观察内容及可用推理摘要
X17	只靠 AGENTS.md 或脚本阻止越界	改为 Linux 强制隔离
X18	只靠 Linux UID 隔离同一用户的不同会话	必须额外进行会话级隔离
X19	Web 隐藏完全访问按钮就足够	后端、Codex 管理策略和执行环境也必须限制
X20	Hooks 可以独立保证安全	Hooks 仅作为辅助检查
X21	Web 服务获得全部用户 HOME 的读写权限	不采用，使用 Worker 和 IPC
X22	直接处理 HTTP 的后台整体以 root 运行	建议改为非特权网关 + 最小特权 Broker
X23	Web 对浏览器直接暴露 App Server RPC	不采用，必须使用业务接口白名单
X24	爷爷奶奶只能使用简单 AI 聊天	被你明确纠正：他们也要操作完整或受限的 Codex
X25	对家庭成员统一写死功能限制	改为可配置的通用权限体系
X26	使用 Agents API	明确不采用
X27	未来只支持 Codex	架构支持扩展 Harness，但首版只做 Codex
X28	任意文件直接走 App Server 通用附件 API	需要自建文件服务和附件适配
X29	沙盒失败后自动回退到不受限执行	禁止，必须拒绝启动

这里我特别提醒三项：
- X24： 不要把“安全编辑模式”擅自写成你已经决定让爷爷奶奶只能聊天。
- X12： 不要再写“会话根目录就是 Codex 沙盒”。
- X09： 不要在新方案中恢复“上传文件后生成路径提示词”的旧设计。

二十一、尚未由你正式决定的事项
下面不是遗漏，而是记录中确实还没有形成最终决定。
编号	待确定事项	为什么需要确认
U01	是否正式采用“安全编辑 / 受控执行”双模式	最后一轮是助手建议，你尚未认可
U02	“禁止工作区内容被执行”的精确定义	要区分直接执行、解释执行、读取型工具和可信系统程序
U03	是否允许某些用户执行工作区外的系统程序	与 U02 相关
U04	是否允许管理员为部分会话开启临时隔离的测试/编译能力	直接影响执行器架构
U05	采用执行隔离方案 A、B 还是 C	需要技术验证
U06	Codex App Server 是每 UID 一个，还是部分情况下每会话一个	与登录态及强制沙盒兼容性有关
U07	每个会话目录最终使用哪些子目录	目前存在必需项与候选项
U08	统一采用 skill/ 还是 skills/	文档中不一致
U09	是否统一采用 /home/{用户}/codex/	早期包含 /mydir/，最后一次明确路径不包含
U10	shared/ 是否是唯一下载出口	需要确定工作区产物导出流程
U11	普通用户能否通过 Web 查看工作区文件树	当前只明确禁止直接访问大多数内部目录
U12	普通用户能否在 Web 中修改规则及技能配置	上传、启用、修改权限尚需区分
U13	Web 是否支持直接编辑文件，还是只支持上传、预览、下载	你最后强调的主要是上传/下载
U14	文件版本历史与回滚范围	目前为建议
U15	会话保留、日志轮转、附件清理策略	尚无具体配额和期限
U16	管理员是否可查看其他成员完整聊天内容	需要明确隐私策略
U17	Web 是否允许多个用户共同操作同一会话	当前主要是每人独立使用
U18	Web 与本地 CLI 同时操作同一会话是否需要支持	你已表示不提倡 CLI
U19	第一版是否包含会话分叉、分组、归档、目标管理	这些是候选能力
U20	第一版需要支持哪些可视文件格式	目前列举较广，需要确定首版范围
U21	Web 端账号认证方式	目前只明确 Web 用户独立登录并绑定 UID
U22	是否允许家庭成员直接 SSH 登录自己的 Linux 用户	此前仅提出可禁止的建议
U23	是否将 ltre_family_codex_web 作为正式客户端名称	目前只是推荐值
U24	选择哪个开源项目作为开发基础	目前只有参考排名
U25	以后是否对外开放或商业化	当前明确仅家庭内部自用
U26	各类系统异常如何自动恢复、何时需要管理员介入	原则已明确，细则未定
U27	文件安全扫描需要做到什么程度	已有校验、隔离要求，但未确定扫描引擎
U28	允许上传哪些压缩格式	当前明确举例 ZIP
U29	是否支持原生文件夹上传	QA 只明确文件、ZIP 和拖放
U30	项目的正式名称	尚未决定


二十二、开发前必须完成的验证项目
这一节整合了 QA 中不同阶段反复提出的验证内容。
22.1 多用户与认证
- [ ] 两个 Linux 用户分别运行自己的 Codex App Server。
- [ ] 两个用户分别使用不同 ChatGPT 账号登录。
- [ ] 认证文件、会话记录完全分离。
- [ ] Web 平台账号正确映射 Linux UID。
- [ ] 设备码登录完整流程可用。
- [ ] 登录失效后重新授权可用。
- [ ] 服务重启后登录状态能够正确恢复。
22.2 会话与流式事件
- [ ] 创建会话。
- [ ] 恢复会话。
- [ ] 列出历史会话。
- [ ] 动态选择模型及推理强度。
- [ ] 文字增量正常回显。
- [ ] 推理摘要正常显示。
- [ ] 工具执行状态正常回显。
- [ ] 审批正常显示、允许、拒绝。
- [ ] 审批期间断线。
- [ ] 任务中断。
- [ ] 任务执行中追加消息。
- [ ] 多浏览器同时观看。
- [ ] 浏览器刷新恢复。
- [ ] App Server 重启恢复。
- [ ] 事件补传去重。
- [ ] log.md 兜底展示。
22.3 文件
- [ ] Web 上传文件。
- [ ] 文件上传完成确认。
- [ ] 附件通过 sessionId + fileId 关联。
- [ ] 普通文件读取。
- [ ] ZIP 安全解压。
- [ ] 规则上传与生效。
- [ ] Skill 上传与启用。
- [ ] 文本及代码预览。
- [ ] 图片及 SVG 安全预览。
- [ ] PDF、Office、Excel 预览。
- [ ] 工作区任务产物导出。
- [ ] shared/ 下载。
- [ ] 非法路径、符号链接与路径穿越拦截。
22.4 强制沙盒
- [ ] 当前 workspace 可读。
- [ ] 当前 workspace 可写。
- [ ] 其他 session 不可读。
- [ ] 其他 Linux 用户 HOME 不可读。
- [ ] 当前用户的 Codex 认证文件对任务执行器不可读。
- [ ] 禁止完全访问模式。
- [ ] 禁止通过审批扩大硬边界。
- [ ] 禁止未经授权的网络访问。
- [ ] 禁止直接执行工作区程序。
- [ ] 禁止解释执行工作区脚本。
- [ ] 验证 App Server 各类执行接口不会绕过边界。
- [ ] 验证外层 systemd / Namespace 与内层 bwrap 兼容。
- [ ] 沙盒失败时拒绝启动。
- [ ] 资源配额生效。
22.5 多会话和高负载
- [ ] 同一用户多个会话并行。
- [ ] 不同用户多个会话并行。
- [ ] 多会话之间没有权限串用。
- [ ] 多会话之间没有日志串号。
- [ ] 多会话之间没有文件串号。
- [ ] 长会话仍能流畅打开。
- [ ] 大量工具输出不造成浏览器明显卡死。
- [ ] 中央电脑资源限制在压力下仍有效。
- [ ] 某用户异常退出不会影响其他用户。

二十三、这次核对最需要你关注的地方
整份 QA 记录中，真正会影响整个架构方向的不是某个按钮或接口，而是以下六个问题。
1. 执行边界
待验证

你要求工作区文件可自由修改但不得执行。需要验证现有 Codex 执行器能否达到这个目标，不能只靠 noexec 或 Hook。

2. 进程隔离
待选型

是隔离 Codex 的工具执行进程，还是隔离整个 App Server，或者定制工具执行层，目前还没有完成技术实证。

3. Web 文件范围
待明确

已确定取消目录同步，但 Web 是否允许浏览和编辑工作区文件、是否只允许从 shared/ 下载，还需明确交互边界。

4. 管理员与家庭成员
待明确

权限要灵活配置，但还没有确定不同角色可以开放哪些类型的命令执行能力，也没有确定管理员对私人会话的可见范围。

5. 首版功能范围
待划分

QA 中讨论了大量 App Server 可选功能，仍需区分首版必需与后续增强。

6. 技术底座
待选型

已完成开源参考排序，但尚未决定独立实现、基于 MIT 项目改造，还是通过多个项目组合借鉴。


我的核对结论
从目前记录看，项目的大方向已经相当明确：
在一台 Linux 中央电脑上，为多个 Web 用户分别绑定 Linux 用户和独立 Codex 账号。所有操作通过 Web 完成，提供近乎 Codex 原生客户端的会话管理、模型选择、推理强度、流式回显、审批、附件、文件预览和下载。每个会话的可信 Worker 管理会话目录，任务执行器只能在独立的 workspace/ 范围内工作，并受到严格的权限与执行限制。未来预留其他 Harness 接口，但第一版只做 Codex。

本次整理没有把所有历史建议都当成你的最终要求。 已否决的方案、技术候选项和待确认事项分别列出，尤其保留了你对原先错误理解的纠正。

你可以直接按编号指出需要修改的地方，例如：
- GXX：文件上传或下载机制哪里需要调整；
- JXX：沙盒和执行权限哪里理解不对；
- UXX：待定事项中哪些现在可以拍板；
- XXX：哪些被我标为否决、实际上你仍想保留。
等你核对并纠正这份清单后，我们再把确认内容转换为详细需求方案。