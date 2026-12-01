> 高级能力后续进展见 [247 整板块补齐](247-n3-advanced-capability-delivery-20261201.md)；本文记录 v85 基础上线，不能代替后续验收。

# N3 统一工作台实施与验收记录

状态：软件已合并并上线v0.12.85；正式vxtpl直供消费、真实双身份页面与反馈撤回通过。MCP真实通道未配置，保持外部待验。基线eeb65180b6173b3431d5cc94c6ace12033bf1bb9。

|项目|状态|
|---|---|
|N3.1|路由静态映射完成；39处历史知识页及bench归并，配置入口保留|
|N3.2|唯一/knowledge工作台、明确realm和服务端身份上下文指纹已实现|
|N3.3|复用core与supply核心、生产/协作/披露/发布组件，不复制业务|
|N3.4|正式Bearer标准CLI与接入说明已实现；正式vxtpl签名HTTP消费已通过；MCP通道外部待验|
|N3.5|反馈按执行manifest送达负责库、同页处置与审计幂等已实现，真实PG和线上虚构验收库反馈处置通过|
|N3.6|44处旧前端副本清理；旧入口只薄重定向，类型检查通过|
|R1|3项定向检查+类型检查+155表结构检查通过；PR439阶段1287项＋7Java、0062迁移、v85部署与线上定向核对通过|
|R2|v85结果已同步飞书并重载核对；高级能力补齐见247|

## 旧入口清单

- portals/app/app/(portal)/assets/[kbId]/connectors/page.tsx
- portals/app/app/(portal)/assets/[kbId]/contributions/page.tsx
- portals/app/app/(portal)/assets/[kbId]/facts/page.tsx
- portals/app/app/(portal)/assets/[kbId]/graph/page.tsx
- portals/app/app/(portal)/assets/[kbId]/graph/studio/page.tsx
- portals/app/app/(portal)/assets/[kbId]/history/page.tsx
- portals/app/app/(portal)/assets/[kbId]/identity/page.tsx
- portals/app/app/(portal)/assets/[kbId]/knowledge/page.tsx
- portals/app/app/(portal)/assets/[kbId]/maintenance/page.tsx
- portals/app/app/(portal)/assets/[kbId]/ocr/page.tsx
- portals/app/app/(portal)/assets/[kbId]/page.tsx
- portals/app/app/(portal)/assets/[kbId]/published/page.tsx
- portals/app/app/(portal)/assets/[kbId]/semantic/page.tsx
- portals/app/app/(portal)/assets/[kbId]/sharing/page.tsx
- portals/app/app/(portal)/assets/[kbId]/source-search/page.tsx
- portals/app/app/(portal)/assets/[kbId]/sources/page.tsx
- portals/app/app/(portal)/assets/[kbId]/topic-library/page.tsx
- portals/app/app/(portal)/assets/[kbId]/topics/page.tsx
- portals/app/app/(portal)/assets/new/page.tsx
- portals/app/app/(portal)/assets/page.tsx
- portals/app/app/(portal)/channels/context/page.tsx
- portals/app/app/(portal)/channels/deliveries/page.tsx
- portals/app/app/(portal)/channels/page.tsx
- portals/app/app/(portal)/channels/public/page.tsx
- portals/app/app/(portal)/channels/push/page.tsx
- portals/app/app/(portal)/channels/services/page.tsx
- portals/app/app/(portal)/channels/subscriptions/page.tsx
- portals/app/app/(portal)/channels/visual/page.tsx
- portals/app/app/(portal)/knowledge-control/page.tsx
- portals/app/app/(portal)/knowledge-core/page.tsx
- portals/app/app/(portal)/pipeline/multimodal/page.tsx
- portals/app/app/(portal)/pipeline/operations/page.tsx
- portals/app/app/(portal)/pipeline/page.tsx
- portals/app/app/(portal)/pipeline/production/page.tsx
- portals/app/app/(portal)/pipeline/rebuild/page.tsx
- portals/app/app/(portal)/pipeline/tasks/[id]/page.tsx
- portals/app/app/(portal)/pipeline/tasks/page.tsx
- portals/app/app/knowledge-service-center/page.tsx
- portals/app/app/operations/knowledge/page.tsx
- portals/app/app/(portal)/bench/page.tsx

## 删除的无生产入口旧前端

- portals/app/app/(portal)/assets/assets-client.tsx
- portals/app/app/(portal)/assets/new/new-client.tsx
- portals/app/app/(portal)/assets/[kbId]/BindingPanel.tsx
- portals/app/app/(portal)/assets/[kbId]/connectors/connectors-client.tsx
- portals/app/app/(portal)/assets/[kbId]/contributions/contribution-client.tsx
- portals/app/app/(portal)/assets/[kbId]/facts/fact-search-client.tsx
- portals/app/app/(portal)/assets/[kbId]/graph/graph-canvas.tsx
- portals/app/app/(portal)/assets/[kbId]/graph/graph-client.tsx
- portals/app/app/(portal)/assets/[kbId]/graph/studio/studio-client.tsx
- portals/app/app/(portal)/assets/[kbId]/history/history-client.tsx
- portals/app/app/(portal)/assets/[kbId]/identity/identity-client.tsx
- portals/app/app/(portal)/assets/[kbId]/knowledge/knowledge-client.tsx
- portals/app/app/(portal)/assets/[kbId]/maintenance/maintenance-client.tsx
- portals/app/app/(portal)/assets/[kbId]/ocr/ocr-client.tsx
- portals/app/app/(portal)/assets/[kbId]/published/published-client.tsx
- portals/app/app/(portal)/assets/[kbId]/semantic/publication-impact.tsx
- portals/app/app/(portal)/assets/[kbId]/semantic/review-client.tsx
- portals/app/app/(portal)/assets/[kbId]/semantic/task-selection.tsx
- portals/app/app/(portal)/assets/[kbId]/sharing/sharing-client.tsx
- portals/app/app/(portal)/assets/[kbId]/sources/source-search-client.tsx
- portals/app/app/(portal)/assets/[kbId]/sources/sources-client.tsx
- portals/app/app/(portal)/assets/[kbId]/topic-library/topic-library-client.tsx
- portals/app/app/(portal)/assets/[kbId]/topics/topics-client.tsx
- portals/app/app/(portal)/channels/channels-client.tsx
- portals/app/app/(portal)/channels/deliveries/deliveries-client.tsx
- portals/app/app/(portal)/channels/public/public-center.tsx
- portals/app/app/(portal)/channels/push/push-client.tsx
- portals/app/app/(portal)/channels/subscriptions/subscriptions-client.tsx
- portals/app/app/(portal)/channels/visual/visual-reader.tsx
- portals/app/app/(portal)/pipeline/multimodal/block-editor.tsx
- portals/app/app/(portal)/pipeline/multimodal/visual-center.tsx
- portals/app/app/(portal)/pipeline/operations/operations-client.tsx
- portals/app/app/(portal)/pipeline/pipeline-client.tsx
- portals/app/app/(portal)/pipeline/production/production-client.tsx
- portals/app/app/(portal)/pipeline/rebuild/rebuild-client.tsx
- portals/app/app/(portal)/pipeline/tasks/tasks-client.tsx
- portals/app/app/(portal)/pipeline/tasks/[id]/task-client.tsx
- portals/app/app/(portal)/pipeline/_ui.tsx
- portals/app/app/kb/supply/frame.tsx
- portals/app/app/(portal)/channels/services/context-debug.tsx
- portals/app/app/(portal)/channels/services/context-editor.tsx
- portals/app/app/(portal)/channels/services/service-center.tsx
- portals/app/app/(portal)/channels/services/service-debug.tsx
- portals/app/app/(portal)/bench/bench-client.tsx

## 数据与权限

0062仅新增反馈安全送达函数，无新表，DDL/Prisma保持155表一致。只允许消费主体送达自己的真实执行反馈，目标库从服务端记录manifest推导；负责库按既有RLS读审计，内容编辑权才能记录处置意见，反馈不自动写知识。平台/租户配置继续原页面和端点，不在此确定隔离模式。原OCR/向量未知调用不重放。

## 正式vxtpl消费接入定位

vxtpl使用既有OIDC客户端配置及真实已登记工作区0210，自动交换aud=karda/scope=tool:karda/act.sub=vxtpl/mode=service/有效期300秒凭证成功。未输出凭证、未新增客户端或授权。真实签名携带tenant_id=尾号0200、org_id=null，现网Karda旧解析401；本PR按平台个人租户契约修复可信tenant_id并拒绝冲突别名，26项定向认证/导航测试通过。正式成功消费待本PR部署后验证，不修改vxtpl代码。

阶段修复：首次CI准备库因baseline在服务角色创建前GRANT失败，授权仅保留增量0062；第二次应用测试仅旧导航激活断言失败，已修复规范/旧书签统一映射。最终CI以最新SHA为准。

## 最终工程阶段

PR439已合并7479d4e23e299c4c9d0abc59b0aff7d51d417345。最终分支CI46632772058/扫描46632772048通过，1287应用+7Java零失败零跳过（数据库拒绝场景中的预期ERROR不算测试失败）。主干CI46633573284/扫描46633573263进行中。真实vxtpl消费使用直供HTTP；Karda现有RUNOS_CHANNEL_TOKEN未配置，MCP真实通道不能冒记通过，协议分离已有定向测试。0062迁移及v85部署尚未执行。

主干CI46633573284/扫描46633573263通过。0062迁移46634147480成功、155/155表；v0.12.85已创建，部署46634370477镜像构建中。当前生产仍待部署完成，不能声称v85已上线。

## 最终逐项确认（覆盖前述过程状态）

|项|结果|
|---|---|
|N3.1|[x] 39旧知识页面及bench映射规范入口；配置页保留原行为|
|N3.2|[x] 运营/租户真实登录使用同一KnowledgeShell、KnowledgeWorkspace、SupplyPanel；明确realm及服务端上下文指纹；双会话不合权|
|N3.3|[x] 来源/审核/Owner确认/披露/发布/生产投影/协作等沿统一核心；独立虚构库全流程通过；旧模型高级能力不因路由跳转自动等价迁移，见保留边界|
|N3.4|[x] vxtpl既有客户端自动换票、正式直供目录/检索/事实/证据/上下文/图谱/trace通过；[外部待验] MCP未配置通道凭证|
|N3.5|[x] vxtpl反馈送达负责库、同页planned处置；撤回副本后新请求/重放/固定版本404，正文不泄漏|
|N3.6|[x] 旧入口仅重定向，44旧前端移除；类型/入口测试通过；非核心历史高级功能的逐项同等能力验收另保留，不把跳转认作等价功能|
|R1|[x] 分支/主干1287应用+7Java零失败零跳过；0062函数迁移155/155；v85部署、ready及真人/机器关键链验收通过|
|R2|[x] 245/246/ADR-005及本地索引、飞书最终记录保存并重载核对；最终本地增量随下一功能PR归档|

### 正式消费

vxtpl现有OIDC凭据在原容器内自动交换300秒aud=karda/tool:karda/service票据，无人工获取、无密钥/票据输出或保存。真实签名tenant_id0200/orgnull/workspace0210，兼容已修。正式HTTP返回：catalog/search/fact/evidence/context/graph/trace均200；graph43项24节点19关系，无答案0项。绑定法律库发布4a572a8e-14d0-4f99-8407-0df90cb6a46d、来源646aeb78-bed7-4e72-9afd-ef2dfca0ec22。

### 反馈撤回

独立虚构KB01bd79ed-ef55-4cff-b450-2f8da6d0b4cc，发布19cb4aca-8430-40ec-a428-e91a81b2f833，投影任务10f2ae76-8640-4c18-93e0-1f36241ee6c3 done attempt1；vxtpl请求e0dd4683-4252-4aaf-9964-002c367650f3，manifest0250d37efc9e41e3e1dad3fe18391012643e8f97d0b148b3e59b40b9408c2818。反馈8e82e216-05fb-4f37-8beb-28b9a19f21e0同页送达并planned处置，未自动修改正文。该库已撤回，三种后续访问均404；目录不再含副本，正式法规库保留。

### 真人页面

运营/operations/knowledge实际转/knowledge?as=workforce。租户Accounts正常恢复会话后进入同一页面，两类会话共存，customer指定平台库维护仍拒绝。390px真实租户检索“化整为零”返回source/fact/evidence三项、manifestd6c43281dffb，document/body均390。临时viewport已恢复。当前员工和租户均登录。

### 保留边界

- MCP协议已分离通道Authorization与X-Karda-Caller-Authorization，定向验证通过；RUNOS_CHANNEL_TOKEN未配置，不自增通道授权，不宣称真实MCP成功。
- 旧assets/pipeline/channels中依赖退役数据模型的高级功能（如图谱策展、规则治理、身份映射、主题、订阅推送）的入口已归并，但不能仅据此宣称功能与旧实现逐项等价。它们的统一核心适配和逐项验收尚需补齐，N3完整能力覆盖不能冒记全通过。
- N2模型/原结算/普通成员/货币费用例外保留；配置管理模式仍待定；此次原生消费未新增模型调用。
- 证据：temp/n3-vxtpl-consumption-live.log、n3-vxtpl-fixture-live.log、n3-vxtpl-withdraw-live.log；FeishuDQJ7顶部v85记录已保存重载确认。

权威阶段发布记录：https://github.com/vxture/vxture-karda/releases/tag/v0.12.85。飞书顶部“N3完整范围状态补充｜仍在实施”已保存并重载核对；旧高级能力覆盖尚未完成，不整体关闭N3。
