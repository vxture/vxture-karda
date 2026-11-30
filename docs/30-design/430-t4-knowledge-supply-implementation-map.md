# T4 统一知识供给实现映射

2026-11-30：226已批准。状态：六项软件实现及集中自动验收完成，v0.12.74已上线；v0.12.75已上线，真实/外部验收保留。

- 已签名Accounts客户会话、正式tool:karda短票据作为消费身份依据，scope/aud/act/exp验证沿用既有gateway。公共供给不依赖Karda私有产品订阅/本地角色；管理和私有读取仍requireAuth/现有Actor。Agent实例维度协议缺失时只允许正式调用产品主体，实例限制拒绝配置，不信任自报agentId。
- 公共读取只经过有界SECURITY DEFINER函数返回T3公开payload/批准引用/当前许可指纹，绝不返回原始revision正文或存储键。原件函数仅在来源能力允许且精确公开release有效时返回内部对象元数据，下载前后复核。
- 管理域沿用scoped Actor；消费域单独consumer事务上下文/RLS，只能读自己服务/偏好/调用。租户私有组成额外使用正式客户Actor逐库readRelease，服务票据无用户不得消费私有。
- Service/Collection共用有类型kind的组合实体和不可变版本，ref为kb或bundle、fixed或follow；最多20库、4层、最多100结果、256KB上下文。解析为精确ExecutionManifest，最终返回重解析指纹，不复制事实。
- 拒绝策略只收窄已公开消费，作用域限定资产责任空间；平台策略管理权限显式使用content.publish及library.manage交集，普通Owner不自动拥有。无字段任意JSON授权。
- 无跨请求结果缓存首期保持no-store，manifest消费者指纹包含权限/配置/策略/来源资格；禁止旧公共缓存/opt-in链旁路。历史call仅存manifest和摘要，重放需当前资格。
- T4仅原生知识读链，不新增模型调用/账单主体；缺正式运营费用时模型增强准确暂停。规则/Schema引用使用release实际清单，非Ontos。

## 实际落点

| 能力 | 模块/页面/约束 |
|---|---|
| 公开有效目录 | supply.catalog/current只返回T3批准payload与最小引用，当前披露/许可/来源/head/projection均有效才返回 |
| 消费身份 | publicCustomer使用正式会话/中心会话状态；supplyTool沿用正式tool:karda签名/期限/actor；公共不依赖Karda管理订阅 |
| 私有组成 | resolveExecution逐库调用既有Actor/readRelease，OBO再delegatedAccess；service模式无私有资格 |
| 例外 | supply_policy按目标库管理+发布交集写入；selector all/tenant/subject/product、action/field/期限/服务、版本停止 |
| 组合/版本 | supply_bundle(kind=service/collection)+version、DAG/深度/重复/预算、独立激活；ExecutionManifest最终重解析 |
| 统一读链 | executeSupply/resultFor search/fact/evidence/graph/context/export；supplyOriginal原件/视觉前后当前资格核验 |
| 原件与字段 | 最小SD原件函数仅输出内部元数据给服务层；客户端不见对象key；许可不足拒绝；字段隐藏先于检索匹配 |
| 偏好/追踪/反馈 | consumer-key RLS隔离，版本CAS偏好；不可变execution仅清单/状态/计数/字节/错误，feedback不写知识 |
| 冲突/映射 | 多源观点/同名实体保持独立；mapping审核/过期/撤销，执行清单只含当前有权且精确两端映射 |
| 旧运行入口 | public-knowledge/original、knowledge-services/invoke旧API返回409指向统一入口；旧工具backends不再读取旧公共/semantic链；历史表不删 |
| 接入与页面 | /knowledge-service-center不受私有管理套餐限制；双端工作台展开同SupplyPanel；/api/tools/knowledge_supply与MCP共用签名读链 |

现有MCP channel身份/参数不能充当本工具的Agent身份：额外正式tool:kardaBearer才可调用，协议未提供无workspace主体或可信Agent实例时准确拒绝。旧工具的模型增强拒绝码明确费用契约缺失，不自动调用Atlas或上报到任意客户。首期无跨请求结果缓存，无需引入新缓存/向量/图基础设施。

固定组合版本以version.approved_by/approved_at证明历史独立审批；未审版本在消费RLS不可读。公开浏览仅列当前有效版本，明确fixed引用可解析已批准历史版本并重新核验当前组成资格。嵌套服务的例外沿整个引用路径求交，不能用fixed bundle ref或再套一层collection绕过指定service的deny。


## T4最新软件交付状态

2026-11-30：T4.1–T4.6软件整体交付并上线v0.12.75/cac48ca0deedee3a64e621549c0f6b7c0c763e2a。PR418/419/420均合并；最终分支CI46301055836/scan46301056021、mainCI46301478982/scan46301479003通过，1255应用+7Java零失败/跳过。0057固定SHA迁移46298611695成功153/153表；最终部署46301816160成功。线上health/ready200，db/redis/storageConfig/Jena全部ok；供给两域匿名/伪造401，无Bearer/伪造Bearer工具401，消费页面307直接auth/login?returnTo回跳，运营页面307独立门禁，RSC含正确重定向。真实UI/390px/#409/Agent及上游协议/计量/连接器/Feishu同步仍待验，T5待计划审批。

默认开放与主体例外、多库版本组合、统一读链/原件能力、消费偏好/追踪、跨库冲突/审核映射/撤回均已有实现与真实PG自动场景证据，详226第13/17节。仓库必需门不能代替真实Agent或人工操作验收。T5产品/租户配置分层仍待计划审批，剩余1个建设批次。
