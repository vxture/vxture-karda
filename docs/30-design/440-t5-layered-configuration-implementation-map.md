# T5 分层配置实现映射

2026-11-30，227整体已批准。状态：软件已上线v0.12.76；真实UI/外部待验。

## 单一配置权威

configuration/contract注册20个有类型业务项。层为operations/product_default/product_force/tenant/library/personal；产品key固定karda，租户key为正式space:workspace，库key为已授权kbId，个人key为正式consumerKey。当前租户配置遵循现有正式workspace工作上下文，不跨工作区写全租户策略。平台资产没有伪造workspace。

普通产品默认支持租户合法覆盖；库/个人预算只收窄，产品强制最后求交/min/max/禁止优先。质量警告策略以true收紧；不能关闭既有错误/独立审核/披露/许可规则。每个值返回来源链、revision、请求/有效值、受限解释、消费者和生效时机。原覆盖保留，约束放宽后按规则恢复。

## 物理模型与权限

0058新增config_profile/config_version，155声明表。profile每层每scope一条当前版本；version不可变，记录registry_version、hash、request、理由、作者及恢复来源。事务本地karda.config_scope/RLS；runtime只读正式上下文层，无上下文拒绝。config.read/config.manage为独立运营业务权，Owner不自动获得；客户管理使用现有product.manage，库参数需自身范围的archive管理权，协作投稿不改责任方库策略。个人偏好不修改租户规则，正式调用产品偏好不冒充自然人。

统一解析读取持有事务共享配置锁，写命令持有独占锁；CAS/预览hash/当前身份再次核验，提交前陈旧预览拒绝。影响仅配置profile数量和在途任务聚合，不读取私有正文；未配置租户总量未知显示null，不声称全平台租户计数。

## 真实消费者

| 注册项 | 落点 |
|---|---|
| operations.displayName/description/announcement/supportUrl | management.readSettings→真实运营概览 |
| production.enabled/automaticEnabled/maxAttempts | enqueue、worker领取/外部步骤/最终落库、后台调度 |
| sync.minIntervalMinutes | connectionSave、sync及scan完成的next_due |
| source.maxBytes/formats | uploadSource/proposalFile前后及worker原件读取/落库，继续与平台容量求交 |
| publication.blockWarnings | manifest提交/复核/发布及project激活前，独立审核不变 |
| supply.topK/contextBytes/maxLibraries/maxDepth/actions | resolveExecution/catalog、统一调用/原件读链，逐库约束及当前消费者层 |
| supply.defaultService/kbIds | 统一默认服务解析和叶子范围限制，空范围不增加grant条件 |
| graph.maxNodes/layout | 实际graph结果节点预算、G6布局 |

任务入队input.effectiveConfig保存起始快照，执行不改历史参数；当前暂停/收紧和授权/来源/发布资格重新核验。T4 manifest记录配置hash/revisions与库级配置hash，返回前重新解析。未引入跨请求配置缓存。

## 入口与迁移

运营/api/operations/configuration、租户/可信消费者/api/configuration；运营settings复用ManagementFrame、租户/configuration及现有库工作台/服务偏好共用ConfigurationPanel。字段编辑、来源解释、预览/确认、恢复继承和版本恢复，非整块JSON编辑。

旧ops_product_settings展示四项迁入operations；旧自动暂停false映射产品强制automaticEnabled=false，true不新增默认强制。旧domain/jobMode无统一核心消费者，退役，不谎称已迁入可用项；历史保留。supply_preference合法现有值迁入personal，同主体键。旧settings与preferenceSave写入口409，旧表写权撤销；无永久双写。迁移新增版本保留原审计引用，重放不会覆盖已有配置。

## 验收与边界

227 V01–V16对应contract.test/configuration-postgres.test，以及T4真实PG服务预算/图谱场景。T5 PG使用独立config_acceptance_UUID数据库，避免全局配置更改影响其他并行回归。真实员工/客户UI、390px/#409、正式Agent及外部费用不以夹具替代。仅Karda，未授生产角色/团队、未改平台、未删历史。


## T5软件正式交付状态

2026-11-30：T5.1–T5.6软件整体交付并上线v0.12.76/d6415affcc07e77994b78c364803cd2ad6f1af84。PR421/422合并；最终分支CI46340403866/scan46340403878及mainCI46340858273/scan46340858343全部通过，1259应用+7Java零失败/跳过。0058固定SHA迁移46341326194成功155/155表；正式部署46341516381成功。线上health/ready200确认版本与SHA，db/redis/storageConfig/Jena均ok；双域配置API匿名/伪造401，租户configuration307直接Accounts回跳，运营settings307独立门禁，RSC含重定向。首轮ready/运营页面连接超时已定点复核通过，完整证据temp/t5-live-first.json和t5-live-v76.json保留。真实员工/客户界面、实际390px/#409、正式Agent/上游协议/计量/连接器及飞书最终同步仍待验。
