# T2 统一生产实现映射

2026-11-29：用户已整体批准224。状态：实施中，未验收上线。

## 冻结边界

复用T1 knowledge_base/content/revision/review/release，来源原件、解析定位与同步配置通过knowledge_source_asset/immutable knowledge_source_snapshot关联精确来源修订；不复制事实成为另一编辑核心。统一任务保存任务范围、输入修订、类型、步骤、租约、尝试与幂等key；执行授权由任务绑定的加密有期RP委托重新求当前身份，不保存明文session/token。后台不刷新个人会话。

解析复用normalizeSource/parseFastPath/snapshotIR，网页/API复用automatic.config/scanPage/publicGet，不新增通用网络执行器。对象按space/kb归属存储，仅经授权原件端点读取；存储计量保持真实tenant workspace与platform产品空间分开。候选是统一revision的治理状态，不自动发布。

发布冻结manifest和outbox，worker在DB事务外执行Jena/索引构建，再于短事务内核验输入、当前资格、租约和预期head，全部必需投影ready后激活；失败保留旧head。全文与图投影均有精确release引用，不作第二真值。消费读回先核验PG当前资格，不能直接相信投影/缓存。

授权：新增production动作对应workforce production.manage与客户data.write；source仅管理来源，内容edit管理候选，review/publish不变。运行事务限定当前kb，任务调度只允许读无载荷的待执行任务标识；读取/执行正文仍需解密有效委托及正式身份核验。

双端共用知识功能组件与标准Shell槽位。平台与客户身份和导航适配独立，平台不读取客户shell/session。迁移先盘点可验证provision归属，不批量猜tenant；旧生产入口转统一核心或显式停止，保留历史，不删账户/授权/审计/契约。

## 完成门

224 V01–V15，真实PG任务/撤权/投影故障与真实员工/客户浏览器分别登记；T1真实界面/#409尚待登录。缺正式平台AI计量时仅相关模型步骤准确暂停，不用假workspace或客户额度。

## 实际能力落点（T2 PR416）

| 能力 | 复用及统一落点 | 页面/权限 | 实际边界 |
|---|---|---|---|
| 文件与手工来源 | production.uploadSource/统一source修订、asset、snapshot；原件对象按space/kb隔离 | 共用来源区；source | 8MB文件；手工文本沿用核心编辑 |
| 单网页/站点/API | automatic.config/scanPage/publicGet；source_connection与scan任务 | 共用连接器表单；source | 已复用SSRF/DNS锁定、robots、检查点、凭据加密；外部真实站点需单独验 |
| 同步恢复 | connectionRevision、cursor/heads、租约、暂停恢复与有限重试 | 共用任务区；source/production | 来源变化出新修订，权利未确认保持unknown；不自动公开 |
| 原生解析 | normalizeSource/parseFastPath/snapshotIR | PDF/DOCX/XLSX/PPTX/文本同任务区 | 保留页/段/单元格/幻灯片定位；无新增音视频解析 |
| 模型/OCR/视觉 | 既有Atlas extract/recognizePdf/visualSource | 模型候选、OCR任务、视觉区域原件预览 | 客户用真实tenant/workspace；平台费用契约758仍开放，平台AI准确暂停；视觉清单与渲染无需模型 |
| 步骤与恢复 | production-worker/external检查点、task_event、lease与输入修订围栏 | 执行一轮/暂停/取消/重授权重试 | 成功外部收据可复用；未知结果暂停等待核账，不宣称远端exactly-once计费 |
| 知识维护 | 唯一knowledge_content/revision候选状态与类型表单 | 编辑/接受/剔除/证据核对；edit | 人工接受不等于独立审核；同名实体不隐式合并 |
| Schema/质量 | 既有validateOntology/projectRdf，qualityReport | 质量提醒、来源/范围/关系端点阻断 | Schema可版本引用；同题冲突/同名实体为可审阅提醒，非自动语义裁决 |
| 发布/图检索 | service.publish→持久project任务→Jena/全文/可选向量→CAS head；publishedView | 共用发布检索/G6；review/publish | 必需投影未就绪不激活；撤回/来源撤权以PG先拒绝；公共消费T4 |
| 两域Shell | 同一workspace/production-panel，独立身份适配，DS ShellViewport/Header/Brand/PageContainer | 运营/客户各门禁；Opera16px | 真实桌面/390px、员工/客户操作及409退出仍待验，未以夹具替代 |
| 旧库迁入 | legacyInventory/core_adopt_legacy，provisioned精确tenant/workspace | 客户历史迁入入口；create+真实归属 | 保留库/文档ID，原件入统一asset与parse；缺原件清单；来源权利须复核 |
| 历史事实/实体/证据 | productionView受范围控制的history，原ID/裁决/证据只读 | 共用历史知识区，每类最近200项 | 不复制历史事实为第二可编辑核心，不自动进入新发布，依据原件重加工核验 |
| 旧生产停止 | middleware旧写入口409；instrumentation不再启动旧加工/视觉/automatic生产worker | 旧GET作历史，409指向统一工作台 | 旧api/kb、production-center、connectors、visual-knowledge、knowledge-operations、channels写入切换；外部旧调用方须更新，非双写兼容 |
| 历史范围封口 | document/entry/assertion/entity/binding/task及span/snapshot/evidence/mention的RLS | 当前core范围；缺上下文无迁入数据 | 迁入旧表只读；不删身份/授权/密钥/审计/三契约 |

## 切换与回退

0055为增量DDL，6新表（141总表）；baseline/column locks/Prisma同步。先固定SHA执行db-init，成功后发布同SHA镜像。迁入是用户在已核验客户范围中显式执行；本批不对生产旧库猜归属或自动批量迁入。旧API写操作返回409，历史读取保留。停用旧worker后统一后台仅持任务元数据索引，执行前读取当前正式身份及本地动作交集。

故障先暂停连接器/任务并撤回有问题发布，保留旧有效头与不可变收据。回退版本必须包含统一范围门禁/旧写停止，不能回到旧独立生产或绕过授权的v0.12.70前路径。DDL和原件不做逆向删除，外部结果未知需核账后处理，不自动重复付费调用。


## T2软件正式上线（2026-11-30）

PR416合并6a672141cbe10faa8c4f12c3cdf6dc33452d6774；最终分支CI46282028106/scan46282028035及主干CI46282383462/scan46282383422通过，1250应用+7Java零失败/跳过。0055固定SHA生产迁移46282726541成功，141/141表；v0.12.71部署46282910587第2次成功（第1次仅Maven Central429，重试失败任务）。线上health/ready200确认版本及SHA，db/redis/storageConfig/Jena均ok；两核心API匿名/伪造401，页面307正确域门禁，RSC携带307重定向且无受保护Shell。

T2.1–T2.6仓内软件已实现并上线；R1自动阶段通过、真实员工/客户桌面/390px和409退出待验；R2部署/线上探针完成、飞书同步待浏览器接管返回。平台模型/OCR费用758及真实外部连接器/Atlas账单待联调。本批整体验收仍未关闭，不以软件上线替代真实业务验收。
