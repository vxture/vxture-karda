# T4 统一知识供给实现映射

2026-11-30：226已批准。状态实现中，尚未验收/上线。

- 已签名Accounts客户会话、正式tool:karda短票据作为消费身份依据，scope/aud/act/exp验证沿用既有gateway。公共供给不依赖Karda私有产品订阅/本地角色；管理和私有读取仍requireAuth/现有Actor。Agent实例维度协议缺失时只允许正式调用产品主体，实例限制拒绝配置，不信任自报agentId。
- 公共读取只经过有界SECURITY DEFINER函数返回T3公开payload/批准引用/当前许可指纹，绝不返回原始revision正文或存储键。原件函数仅在来源能力允许且精确公开release有效时返回内部对象元数据，下载前后复核。
- 管理域沿用scoped Actor；消费域单独consumer事务上下文/RLS，只能读自己服务/偏好/调用。租户私有组成额外使用正式客户Actor逐库readRelease，服务票据无用户不得消费私有。
- Service/Collection共用有类型kind的组合实体和不可变版本，ref为kb或bundle、fixed或follow；最多20库、4层、最多100结果、256KB上下文。解析为精确ExecutionManifest，最终返回重解析指纹，不复制事实。
- 拒绝策略只收窄已公开消费，作用域限定资产责任空间；平台策略管理权限显式使用content.publish及library.manage交集，普通Owner不自动拥有。无字段任意JSON授权。
- 无跨请求结果缓存首期保持no-store，manifest消费者指纹包含权限/配置/策略/来源资格；禁止旧公共缓存/opt-in链旁路。历史call仅存manifest和摘要，重放需当前资格。
- T4仅原生知识读链，不新增模型调用/账单主体；缺正式运营费用时模型增强准确暂停。规则/Schema引用使用release实际清单，非Ontos。
