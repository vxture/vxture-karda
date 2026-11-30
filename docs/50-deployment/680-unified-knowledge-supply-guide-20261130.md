# T4 统一知识供给操作指南

2026-11-30。226整体批准，430实现映射。状态：软件实现与集中自动验收通过，v0.12.74已上线；v0.12.75已上线，真实/外部验收保留。

## 使用入口

客户访问/knowledge-service-center，使用正式Accounts会话；无需Karda私有管理套餐消费已公开知识。运营/租户现有知识工作台内也可展开“知识服务中心”，管理动作仍校验正式Karda业务角色。公共默认开放只面向已验证主体，匿名不会读到工作台或知识；不是互联网匿名全文站。

公共目录只列当前有效的公开release及批准元数据。选取用途所需知识库，选择检索、事实、证据、图谱、上下文或导出；未选择时可使用配置的默认服务。结果展示库/release/内容修订/证据定位/manifest、冲突和显式映射。原生读链不调用模型，也不自动扣客户模型额度；正式产品运营模型费用758未交付时不声称已支持模型增强。

## 服务与集合

管理者创建service/collection，逐项加入kb或bundle引用。public组成读取T3批准payload；private组成由实际用户的当前Karda权限逐库读回，service模式短票据不能消费私有库。最多20库、4层、100结果、256KB；各级预算和消费偏好只收紧。

follow每次解析当前有效版本；fixed指明release或组合version，仍校验当前撤回/许可。保存生成不可变配置版本，另一位具发布权的人员独立审核激活。激活前重验引用，循环/重复/公开含私有组成被拒绝。停止服务保留历史，恢复选择有效版本重新激活；不删除调用历史。

## 例外与实体映射

目标库管理与发布权限交集的人员可创建拒绝例外：all/tenant/subject/product、动作/字段、起止时间、可选服务范围、理由。主体写customer:正式subject或product:正式调用产品；Agent实例尚无正式可信协议，不接受自报agentId授权。停止例外保留记录。正文/标题字段隐藏在匹配查询之前执行，避免搜索命中泄漏被隐藏正文。

原件、视觉预览、全文、摘录、导出分别求许可；检索成功不代表可下载原件。公开原件端点先核对精确发布和能力，内部对象键不返回客户端，取回及渲染后再次复核。私有导出另需data.export/content.export，私有原件需当前来源操作范围。

实体映射记录精确两端kb/release/content和理由，独立人员审核。未审核、过期、撤销或两端不在当前执行清单时不会参与结果；没有映射时同名保留独立节点。映射只供关联展示，不修改原库事实或自动裁决冲突。

## 消费偏好与追踪

偏好只影响当前真实消费主体：库范围、默认服务、结果及上下文预算。库范围留空不额外限制，不要求逐库opt-in。不能给其他租户扩权，不改变公共资格。不同tenant/workspace/product/user分别保存。

每次执行保存不可变ExecutionManifest与hash，绑定主体资格、release、权利/策略、服务版本、偏好版本及预算。返回前重新解析，版本/策略/许可变化准确失败。无跨请求结果缓存，响应no-store；重复请求即使有历史收据也重新核验，不能拿旧成功读取已撤知识。

追踪仅保存范围/版本/状态/结果数量/字节/拒绝码，不保存查询正文、结果正文、密钥或原件内容。反馈挂在自己有权读取的执行记录，不自动变成知识或修改已发布事实。失败请求不返回部分未授权内容。

## 智能体接入

POST/api/tools/knowledge_supply，使用现有正式RS256 tool:karda票据，aud=karda、act.sub、org/workspace、mode及最多5分钟期限。action=catalog，或action=invoke配invocation（requestId/action/refs或bundleId/query/topK）。原件/预览需action=original/preview和单独original invocation。自报tenant/workspace/agentId不是身份，未知输入字段拒绝。

MCP的karda.knowledge_supply共用同一引擎，除既有channel认证外还需正式tool:karda Bearer。旧MCP“参数里的tenant/workspace”不能替代本工具的可信票据；旧知识工具运行后端停用，明确返回统一入口或协议缺失。

公共票据不走私有产品订阅门；OBO私有组成另外重新验证delegatedAccess及真实产品权限。正式无org/workspace Agent协议未交付时不凭空构造，当前支持的是正式票据的调用产品身份，实际Agent与平台联调单列。

## 迁移、验收与回退

0057新增7张表，共153张；baseline/increment/locks/Prisma同步。旧public-knowledge及original、knowledge-services及invoke转409统一入口，旧public_binding/caller列表不自动转换为deny，不保留另一条独立事实/发布消费后端。历史表、角色、密钥、身份、审计和三契约保留。

最终分支与main门通过后，固定SHA迁移再部署同SHA，核对版本/依赖/匿名与伪造门禁。回退不能恢复旧opt-in默认拒绝语义或原件泄漏；必要时停供给并前滚修复，不删历史。

226 V01–V16区分真实PG自动场景、真实Accounts/Agent、桌面390px及外部费用。T1–T3真实界面/#409/平台758/外部账单和Feishu手动登录接管仍保留，不随本批匿名探针或合成身份测试关闭。T5配置分层未获批准，不在本批自动启动。

对接issue103：出站结果带reviewed_release、精确release/contentRevision、公开发布时间及基于实际可披露字段的contentDigest（karda-disclosed-content/v1），不把审阅过等同事实已证实，不虚构断言Agent/断言时刻。本文档给出产品供给方向与撤回语义，真实yucer/Runos联调及其禁外发字段仍需双方正式核验；不能据T4软件关闭该issue。issue102属于真实OCR响应/模型计费契约，T4不新增OCR调用或证明真实账单，继续由T2/平台758联调记录承接。

历史固定组合版本：只允许已独立审核过的历史配置版本；未审草稿不能因audience写为public被读取。调用时仍核验当前公共资格和所有嵌套服务例外。当前目录只列有效现行版本；fixed引用的历史配置不会自动改成当前版本。


## T4最新软件交付状态

2026-11-30：T4.1–T4.6软件整体交付并上线v0.12.75/cac48ca0deedee3a64e621549c0f6b7c0c763e2a。PR418/419/420均合并；最终分支CI46301055836/scan46301056021、mainCI46301478982/scan46301479003通过，1255应用+7Java零失败/跳过。0057固定SHA迁移46298611695成功153/153表；最终部署46301816160成功。线上health/ready200，db/redis/storageConfig/Jena全部ok；供给两域匿名/伪造401，无Bearer/伪造Bearer工具401，消费页面307直接auth/login?returnTo回跳，运营页面307独立门禁，RSC含正确重定向。真实UI/390px/#409/Agent及上游协议/计量/连接器/Feishu同步仍待验，T5待计划审批。

默认开放与主体例外、多库版本组合、统一读链/原件能力、消费偏好/追踪、跨库冲突/审核映射/撤回均已有实现与真实PG自动场景证据，详226第13/17节。仓库必需门不能代替真实Agent或人工操作验收。T5产品/租户配置分层仍待计划审批，剩余1个建设批次。
