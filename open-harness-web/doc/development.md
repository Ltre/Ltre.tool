# 本地开发、初始化与双站启动

当前交付与验收范围见 [R02](dev-progress/R02.md)。本轮已接真实Web身份和持久会话；真实Codex、消息/文件及完整后台仍待后续实现。

## 环境和账号初始化

已验证Windows、Node24.17.0、npm12.0.2、Chrome158.0.8127.37。使用项目本地依赖；Node内置SQLite3.53.0，无额外原生数据库安装。已有R01开发进程需在原终端Ctrl+C停止后再使用新版启动器，本轮测试没有关闭用户已有服务。

从Ltre.tool根目录进入子项目，在普通交互终端运行：

```powershell
cd open-harness-web
npm ci
npm run setup
npm run user:add
npm run dev
```

已有本地依赖时不必重复npm ci。setup只允许首次初始化，交互输入管理员用户名、两次密码和全局客户端名称；user:add在初始化后创建普通Web成员。本轮没有注册入口、默认账号或默认密码，测试身份只由test/中的隔离测试启动器创建，正常启动不会载入它们。

密码至少12位，不接受命令行/环境变量传入，输入不回显；终端恢复正常后才提交账号。需支持TTY/raw mode；受限终端若拒绝恢复输入模式，使用普通交互终端重试，不把密码写进脚本/日志。用户名为3～32位字母/数字/下划线/短横线，按小写保存。

- 成员前台：http://127.0.0.1:5173。
- 管理后台：http://127.0.0.1:5175。
- Gateway分别监听127.0.0.1:4310、127.0.0.1:4315；开发服务器代理本站API并保留Host，浏览器只使用本站业务API。
- Ctrl+C停止本次启动的前后台进程。后端改动需重启，两个前端支持HMR。

管理员可以分别在两站登录，但必须各自登录；普通成员不能进入后台。管理后台目前可读取/保存客户端名称，含版本冲突反馈；原生账号尚未连接，因此全局首次原生登录锁名/双确认解锁仍待R13。

## 本地数据与会话

默认数据库为平台自己的 `.local/platform.sqlite`，使用SQLite WAL、事务和唯一约束。数据库存密码scrypt哈希、服务端Web登录记录、会话元数据、设置和最小审计；不存原生Codex凭据。认证Cookie中的随机令牌仅保存哈希，CSRF令牌由本站登录会话绑定，不写浏览器localStorage。

登录后可新建、列出和打开自己的Web会话，刷新/重启后仍保留，显示“待连接Codex”。此时尚未创建原生Thread或成员HOME目录。当前列表返回最近100条，所有记录仍持久保存；完整会话导航/检索及管理后续补齐。退出、过期或账号停用后旧Cookie不能继续调用业务API。

成员站点没有后台页面/管理API，后台不承载成员工作台；两站构建分别输出dist/web、dist/admin。开发文件服务只允许本站源码、共享packages和node_modules，不能下载数据库、测试目录、维护脚本或另一应用源码。开发布局预览已移除，浏览器偏好不能代替登录。

## 配置与构建

```powershell
npm run build
npm start
```

build先检查Gateway/契约、两个Vue应用与测试类型，再输出dist/node、dist/web和dist/admin及source map。start启动两个只监听回环地址的生产Gateway，默认本机4310和4315；生产Cookie始终Secure，正式登录应经HTTPS反向代理，不把本机HTTP构建检查当生产TLS验收。

可设置以下环境变量，前后台公开origin必须不同：

| 变量 | 默认 / 含义 |
| --- | --- |
| OHW_DB_PATH | .local/platform.sqlite，两个Gateway共用同一个平台数据库；与Codex状态分开 |
| OHW_PORT / OHW_ADMIN_PORT | 4310 / 4315，后台API监听端口 |
| OHW_WEB_PORT / OHW_ADMIN_WEB_PORT | 5173 / 5175，开发前端端口 |
| OHW_MEMBER_ORIGIN / OHW_ADMIN_ORIGIN | 开发时对应上述前端地址；生产时配置两个不同HTTPS域名 |

例如生产配置可用https://app.example.com和https://admin.example.com作为占位，真实域名由部署者指定。后端逐请求核对配置Host及写请求Origin/CSRF，不信任任意X-Forwarded-Host或客户端角色；代理需保留公开Host/Origin，不能把成员站点的后台路径转到管理服务。生产会话为Host限定的Secure/HttpOnly/SameSite=Strict Cookie，无父域共享Cookie。正式DNS/证书/HTTPS代理的实际部署与复验在R46，本轮没有操作这些配置。

## 验证和接续

```powershell
npm run typecheck
npm run build
npm run test:api
$env:OHW_BROWSER_CHANNEL='chrome'
npm run test:e2e
```

浏览器测试使用独立数据库和端口：开发成员/后台5174/5176、Gateway4312/4314，以及构建版HTTP测试站点4311/4313；不复用或关闭用户服务。构建版浏览器用test模式检查真实构建产物与身份，生产Secure Cookie另有API契约检查，不能冒充生产TLS验证。证据见 [R02目录](../test/evidence/20261130/R02/checks.json)，测试入口见 [test/README](../test/README.md)。

R03将沿用这套身份/会话和双应用，接消息、任务及两个独立回显的数据源；不能恢复未登录预览或将后台回装成员应用。全局原生基线仍为[PENDING_VERIFICATION](../docs/compat/codex/baseline.json)。
