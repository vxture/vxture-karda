# T2 统一生产实现映射

2026-11-29：用户已整体批准224。状态：实施中，未验收上线。

## 冻结边界

复用T1 knowledge_base/content/revision/review/release，来源原件、解析定位与同步配置通过source_record/immutable source_snapshot关联精确来源修订；不复制事实成为另一编辑核心。统一任务保存任务范围、输入修订、类型、步骤、租约、尝试与幂等key；执行授权由任务绑定的加密有期RP委托重新求当前身份，不保存明文session/token。后台不刷新个人会话。

解析复用normalizeSource/parseFastPath/snapshotIR，网页/API复用automatic.config/scanPage/publicGet，不新增通用网络执行器。对象按space/kb归属存储，仅经授权原件端点读取；存储计量保持真实tenant workspace与platform产品空间分开。候选是统一revision的治理状态，不自动发布。

发布冻结manifest和outbox，worker在DB事务外执行Jena/索引构建，再于短事务内核验输入、当前资格、租约和预期head，全部必需投影ready后激活；失败保留旧head。全文与图投影均有精确release引用，不作第二真值。消费读回先核验PG当前资格，不能直接相信投影/缓存。

授权：新增production动作对应workforce production.manage与客户data.write；source仅管理来源，内容edit管理候选，review/publish不变。运行事务限定当前kb，任务调度只允许读无载荷的待执行任务标识；读取/执行正文仍需解密有效委托及正式身份核验。

双端共用知识功能组件与标准Shell槽位。平台与客户身份和导航适配独立，平台不读取客户shell/session。迁移先盘点可验证provision归属，不批量猜tenant；旧生产入口转统一核心或显式停止，保留历史，不删账户/授权/审计/契约。

## 完成门

224 V01–V15，真实PG任务/撤权/投影故障与真实员工/客户浏览器分别登记；T1真实界面/#409尚待登录。缺正式平台AI计量时仅相关模型步骤准确暂停，不用假workspace或客户额度。
