# 原生 RPC 准入表

状态：PENDING_VERIFICATION。当前允许列表为 **空集**，未创建 CodexAdapter 或原生传输。

| 类别 | 当前决定 |
| --- | --- |
| initialize、model/list、thread/turn 与账户相关方法 | 尚未实测，不开放；R05 按固定版本 Schema 审查后再决定 |
| thread/shellCommand、任意 command/exec、通用原生转发 | 禁止 |
| 完全访问、externalSandbox、任意 cwd/roots/UID 或进程级私有技能注册 | 禁止 |
| 未知方法与审批 | 默认拒绝，不推测参数或自动批准 |

平台健康/启动状态接口不代理任何原生调用。后台页面壳没有设备码、凭据或执行控制能力。
