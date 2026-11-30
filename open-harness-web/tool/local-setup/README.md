# 本机私有环境初始化工具

用于准备 open-harness-web/.local/ 下的私有目录框架和空配置文件。当前初始化远程测试所需的连接资料目录；执行时仅进行本机文件操作。

## 初始化目录和配置模板

需要 Node.js（项目使用 Node 24）、Git。无需 npm install，也不会访问网络。

从 Ltre.tool 根目录运行：

```powershell
node open-harness-web/tool/local-setup/init-private-config.mjs
```

从子项目运行：

```powershell
node tool/local-setup/init-private-config.mjs
```

在 tool 目录中运行：

```powershell
node local-setup/init-private-config.mjs
```

在 tool/local-setup 目录中运行：

```powershell
node init-private-config.mjs
```

目录位置由脚本自身定位到 open-harness-web，不依赖终端当前目录。每台开发电脑运行一次即可，重复运行只补齐缺失项，保留已有配置与内容。

生成目录：

```text
open-harness-web/.local/remote-test/
├── ssh-connection.json
├── known_hosts
└── private-output/
```

- `ssh-connection.json`：有效 JSON 模板；host、username、password、privateKeyPath 初始为空，port 默认为 22，按实际端口修改。authentication 可填写 password 或 privateKey；后者通过 privateKeyPath 引用本机专用私钥，不在本文件复制私钥内容。本工具只生成模板，尚不实现 SSH 客户端或连接配置校验。
- `known_hosts`：初始为空。先通过可信渠道核验 VPS 主机指纹，再保存对应 OpenSSH known_hosts 记录；指纹字符串与该文件的完整公钥记录不是同一格式。不自动信任扫描到的公钥。
- `private-output/`：尚未脱敏的临时部署/测试输出；提交证据前人工脱敏，正式测试证据仍进入 test/evidence/。

脚本先检查目录未被 Git 跟踪，且所有目标均被现有忽略规则覆盖；不满足时失败退出，不自动修改 .gitignore 或 Git 索引。项目已有 .local/ 忽略规则。

新私有目录在 Linux/macOS 使用 0700，文件使用 0600（受 umask 限制）。Windows 不自动设置 NTFS ACL；填写真实凭据前，请通过文件夹“属性→安全→高级”限制为当前用户和必要的系统管理主体可访问。已有目录/文件权限保持原样；本机管理员等高权限主体仍可能访问。Git 忽略不代表文件权限保护。脚本拒绝目标目录树中的符号链接/junction 和错误文件类型；请勿在运行期间并发替换目录。

不要把真实配置粘贴到聊天、QA、开发日志或 Git description。Git 忽略不能阻止 git add -f；不要强制添加私有目录。此工具不会自动连接 VPS、修改远程机器或安装 SSH 工具。
