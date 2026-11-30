# N2 Storage 运营库存维护适配

日期：2026-11-30。状态：实现中，尚未合并、迁移或部署。平台依据：飞书Karda v1.2-M3-handoff、独立API v0.7-M2-local；两份已实际读取。平台M2文档明确本地通过、未提交/上线，不能把已有P5发布当作本轮库存服务发布。

## M3-01 作用域与资产归属

租户继续使用真实workspace。运营来自受限服务端workforce客户端绑定的product UUID、明确stable/beta及签名cost_subject UUID，不接受浏览器自选scope。平台知识来源与投稿上传先核验知识库owner_type=platform且space_id为本产品可信平台空间，再使用运营准入。NULL workspace独自不构成运营归属。后台盘点独立于员工会话和任务grant。

一个部署数据库只允许一行operations水位；stable/beta部署必须各有隔离数据库和对象配置，误用同库时唯一约束拒绝另一环境接管，不共用同一绝对库存聚合。scope identity由数据库触发器禁止改写。已有成本主体不重建或重绑，若实际主体变化则明确阻断，另行处理归属迁移。

|资产类别|归属/大小/标识|入口与释放规则|
|---|---|---|
|统一来源原件|受验证平台知识库；byte_size/object_key|uploadSource事务内准入、预留和排队，后PUT；未知PUT继续计量|
|投稿附件|目标库归属；attachment bytes/objectKey；billingWorkspace必须null|proposalFile与来源上传同锁；合并后同物理key计一次；剔除不释放|
|旧document引用|明确平台空间与platform所有者；size_bytes/storage_ref|保留即计；不明大小/归属阻断增长，不按0|
|stored_object|既有台账持有真实workspace|不擅自转运营；若引用落入运营库则报归属冲突，不能双收|
|加工输出|现有候选、图/搜索/向量投影存PostgreSQL，无新增对象文件|没有独立对象存储字节；若以后新增文件输出必须接入同一预留协议|
|历史/归档/被引用原件|原物理对象归属不随逻辑操作变化|不因撤回、取消、归档或人员变化扣库存；本批不提供破坏性的原件清空|

聚合对同scope物理key去重；平台对象若同时被租户引用，停止增长并报冲突，不均摊、不复制账单。旧库存不搬移、不删除真实对象。

## M3-02 服务端库存维护身份

inventory-client.ts复用已有四项运营配置、Accounts issuer及PLATFORM_API_URL。POST /oidc/operations/metering-token的JSON只有scope=operations:storage:report。验证RS256/JWKS、aud=vxture、purpose=operations_inventory、client/product/environment/subject/profile revision及最长300秒，无员工sub/act/delegated。只在进程内短期缓存并合并续取；401有限重取一次，403清缓存、停止派发，须明确恢复。不回退员工、执行或ProviderReporter票。

PUT /usage/operations/gauge仅发送metric/value/observed_at；GET /usage/operations/gauges无query。Karda只报告storage.bytes绝对库存，不自报Atlas/Runos费用、ai.credit或GB-month。

## M3-03 持久化与迁移

0061扩展原storage_watermark：scope_id主键，原workspace变nullable唯一；scope_type与product/environment/cost_subject互斥CHECK。租户旧ON CONFLICT(workspace_id)和Prisma唯一查找保留。新增confirmed_value/confirmed_at/error_code用于诊断与确认。没有新账务表，没有对象删除/迁移。增量可重放，租户行及库存值不清空；应用UPDATE仅授值/水位/重试/确认字段，身份字段无UPDATE授权并有触发器。

完整盘点与水位更新在同一DB事务，以数据库时间及上次值+1ms生成严格递增采样。重试沿用持久快照原时间；确认空库存后才报0。值全程bigint/十进制字符串，范围0..2^63-1。

## M3-04 准入与生命周期

先盘点、持久排队、收精确回执，再GET容量；共享DB锁内核对基线水位、剩余额度与未被远端覆盖的本地保留量，新增<=可用才通过。所有来源/投稿物理增长沿用同一锁，元数据预留与新快照同事务提交后再物理PUT。不明、未配置、陈旧、主体不可用或超额拒绝增长。已超额真实库存仍可收报，不通过删除内容解决容量下调。现有保留原件没有物理释放操作，逻辑归档不会减少字节；未来清理必须全部引用解除且物理删除确认才降水位。

## M3-05 回执与恢复

applied/duplicate核对全部scope/metric/submitted及等值current；superseded要求current严格更新，只确认对应旧快照。UPDATE带scope_id/value/observed_at/pending条件，迟到回执不清新pending。调用期间不持有数据库连接，避免连接池互等。

超时/5xx保留pending并退避，429遵守数值Retry-After；401有限重取，403暂停，409保留审计后重新盘点生成更高水位。最多10次后待人工恢复。库存worker每300秒在没有员工会话时运行；稳定快照每轮重新盘点，旧重试不刷新采样时间。诊断GET execution?view=inventory要求audit.read；POST inventoryRecover需产品级production.manage及audit.read、原因和当前授权，并保留审计。恢复后先完整盘点和回执，不能直接开放增长。

## M3-06 验收与发布

协议测试覆盖精确/更旧回执、跨环境/主体拒绝、>2^53精度、采样与收报陈旧、未知非0、并发取票、缓存票实时撤销。真实PG增加同锁并发边界、旧响应不能清新pending、scope身份不可改写、兼容租户及保留对象。阶段CI尚未运行；不以fixtures宣称真实账单通过。

发布前置：固定平台M2 SHA/迁移/部署证据，明确profile和容量，然后Karda0061与兼容应用、完整盘点收报、受限增长/清理验收。未达到前置不得宣称上线库存闭环。回退需先停止增长；不得回退到运营null免计量路径。保留所有元数据、对象、水位和待报事实。真实双端/390px与M5真实供应商成本仍独立待验收。
