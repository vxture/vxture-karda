# N3 统一工作台实施与验收记录

状态：整体开发中，未合并/上线。基线eeb65180b6173b3431d5cc94c6ace12033bf1bb9。

|项目|状态|
|---|---|
|N3.1|路由静态映射完成；39处历史知识页及bench归并，配置入口保留|
|N3.2|唯一/knowledge工作台、明确realm和服务端身份上下文指纹已实现|
|N3.3|复用core与supply核心、生产/协作/披露/发布组件，不复制业务|
|N3.4|正式Bearer标准CLI与接入说明已实现；真实签名消费待验|
|N3.5|反馈按执行manifest送达负责库、同页处置与审计幂等已实现，PG阶段待验|
|N3.6|44处旧前端副本清理；旧入口只薄重定向，类型检查通过|
|R1|3项定向检查+类型检查+155表结构检查通过；远程CI/迁移/部署/线上待验|
|R2|设计和记录同步中，飞书待最终结果|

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
