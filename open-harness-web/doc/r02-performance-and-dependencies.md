# R02性能预算草案与后续依赖简查

日期2026-11-30，Asia/Singapore。本文件记录本轮可观察的机器与候选依赖，不是长会话、真机或全部预览功能已通过的证据。

## 当前测试机器与数据

详细快照见[环境证据](../test/evidence/20261130/R02/environment.json)：Windows10.0.26200 x64，Intel Core i5-13500H，系统报告16个逻辑CPU、15.73GiB内存；Node24.17.0内置SQLite3.53.0，Chrome158.0.8127.37，Playwright1.65.1。桌面视口1440×960，手机布局视口390×844；未提供代表性手机硬件，不能用桌面缩窗宣称真机性能通过。

本轮数据仅为隔离Web测试身份、少量pending_native会话和设置，没有1万条真实消息或长时间流式负载。构建、登录、重启持久化及权限测试通过不能替代后续性能门槛。

## 建议预算（尚未验收）

沿用总计划建议值，待R29以代表性设备/数据冻结并实测：

| 指标 | 建议目标 | 当前状态 |
| --- | --- | --- |
| 10,000条消息的会话首次可交互 | 桌面≤3秒，手机≤5秒 | NOT_RUN，无消息服务/真机 |
| 持续滚动P95帧间隔 | 桌面≤32ms，手机≤50ms | NOT_RUN |
| 持续流式内存 | 稳定负载窗口内不持续无界增长 | NOT_RUN |
| 多会话/多标签恢复 | 不串身份、会话、事件和审批，游标不丢/不重 | R02仅Web会话/身份子路径验证，其余NOT_RUN |

采集时需固定浏览器/CPU/内存/网络、消息大小与工具输出分布、冷/热缓存、持续时间，保存原始指标及失败。先测再调整，不能只改文字降低门槛。当前同步SQLite仅用于控制元数据，后续事件/大文件仍按计划分离；登录scrypt单进程最多两项并发并做持久限流，仍需后续容量实测。

## 候选依赖的可用性/许可证简查

R02未新增第三方运行依赖；当前SQLite使用已安装Node内置API。以下为本次从npm发布元数据/官方页面核对的候选，不是已安装、已固定、已完成兼容或许可证审查的证明：

| 用途 | 查询结果 / 来源 | 后续工作 |
| --- | --- | --- |
| 编辑器候选CodeMirror6 | @codemirror/view 6.44.2，MIT；[npm发布元数据](https://registry.npmjs.org/@codemirror/view/latest) | 对比移动端/大文件成本，按需懒加载；未安装或认定最终性能 |
| ZIP候选 | yauzl 3.4.0，MIT；[npm发布元数据](https://registry.npmjs.org/yauzl/latest) | 只作为读取候选；R35仍需bomb/链接/穿越与FD安全解压实测，不能信任库名替代安全证明 |
| PDF渲染候选 | pdfjs-dist 6.5.438，Apache-2.0；[npm发布元数据](https://registry.npmjs.org/pdfjs-dist/latest) | worker/资源和权限隔离、版本漏洞核对、按需加载；未接入预览 |
| Office只读转换候选 | LibreOffice官方说明主体MPL2.0且含其他许可组件；[官方许可证](https://www.libreoffice.org/licenses/) | 目标Linux实际可用性、组件LICENSE与受限转换资源/网络/超时待核对，DOC/DOCX、PPT/PPTX、XLS/XLSX六格式均NOT_RUN |

本轮没有安装LibreOffice或转换任何文件，也没有引入未经许可的第三方工程源码。后续选定实际依赖时锁定版本、保留许可证和来源，再运行对应格式/恶意样本与兼容测试。

实现参考：[Node24.17 SQLite](https://nodejs.org/download/release/v24.17.0/docs/api/sqlite.html)、[Node scrypt](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)、[OWASP密码存储](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)、[Vite createServer](https://vite.dev/guide/api-javascript.html#createserver)。
