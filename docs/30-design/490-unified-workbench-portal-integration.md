# 统一知识工作台与门户贯通设计

2026-12-02，S1已批准。继承ADR-005和480配置体系；运营与租户只能有一套知识页面和业务实现。

## 原门户复用纠正（2026-12-02）

用户明确要求复用原租户端，而非重设导航。知识入口必须复用原PortalShell展示层PortalFrame、AppHeader、NavPane、ScopePanel及原4分组20项目录；移除六项简化导航。租户保留原账户/访问事件/搜索/智枢，员工只绑定workforce上下文，Header品牌后Opera常驻。独立entry精确定位既有能力，不因统一实现合并目录。原工具/评测入口保留，员工旧评测接口未适配明确显示，不串用租户身份。纠偏验收以工作计划257为准。

## 页面职责

|入口|职责|共享实现|
|---|---|---|
|/|租户入口，服务端跳转/knowledge?as=customer|不再渲染旧HomeClient或旧home/shell指标|
|/knowledge?as=...|团队知识建设与可消费公共知识概览|KnowledgeDashboard/KnowledgeShell|
|/knowledge/libraries?as=...|库建设、来源、内容、发布与高级能力|KnowledgeWorkspace|
|/knowledge/production?as=...|同一工作台的生产入口|同一KnowledgeWorkspace，保留id/production/task/semantic|
|/knowledge/services?as=...|消费、服务组合、调用与反馈|SupplyPanel|
|/knowledge/settings?as=...|客户或运营团队组织设置|ConfigurationPanel|
|/operations|产品运营准入、人员、全产品配置、执行归集及审计|独立管理职责，不复制知识建设|

员工Header产品名称后常驻Opera，运营管理页和知识页共用OperaTag；16px Funnel Display品牌蓝、淡背景淡描边。租户Header不显示。标签只表达已验证上下文，不参与授权。身份切换显式，不能自动使用另一身份。

## 概览口径

本团队库数及核心任务/激活发布以同一核心RLS读取；公共知识及可消费服务使用统一供给资格。无自有库不等于无公共知识；未知不作零；旧document库/旧任务不再混入当前建设告警。列表最多200条时显式truncated，统计覆盖全部当前可读自有库；受邀协作另列，不混算团队所有权。

## 导航与内容

库id、生产分区production、高级分区semantic、任务task在URL中表达。选库/分区更新历史；前进后退读取对应上下文。任务参数仅在没有明确生产分区时默认打开任务；显式分区刷新不被任务抢占。跨子页携带精确库与分区，身份切换不继承另一身份的授权。旧URL仅翻译导航，不自动迁入旧数据。内容目录默认排除已剔除候选，支持全文片段筛选、类型/精确来源/状态及25项分页；维护工作内容与有效发布分别解释。批量候选以明确选中清单和精确修订执行，不等于当前页。

## 连接器

复用automatic.contract/scanner/network与核心source_connection。完整公开配置均可设置：类型、链接/站点地图、路径、页数、间隔、完整删除对账、鉴权请求头、API字段、页码/偏移/游标与条数。表单未修改字段保留；凭据留空保留，切换鉴权方式须新凭据。保存不执行外部请求，单独发起同步；采集范围变化重置检查点，改名称/间隔不丢检查点。

## 多模态适配

复用visualSource和VisualPayload，不复用旧document身份、旧发布或独立页面。核心视觉盘点任务保存原件asset/sourceRevision与locators；人工表征记录在任务结果，全部修改/复核/回交前后版本写不可变task_event和audit。保存/回交要求source+edit，接受要求source+review；产品Owner可明确本人确认，其他人员独立复核。CAS按任务revision、命令receipt幂等；来源修订变化拒绝旧表征。

预览按当前source授权获取原件，使用既有renderer裁剪归一化矩形。接受后回交新的pending来源，正文明确“人工视觉表征”，权利及有效性unknown须后续人工确认；不将人工整理冒充原生文字。原件修订、区域、表征版本和局限保留。发布manifest必须含原件依赖且原件修订/当前接受版本有效；表征重新编辑或剔除撤回现行发布，避免旧表征继续消费。解析/整理不触发模型；OCR实际成功仍按既有外部模型保留。

## 权限与恢复

公共服务消费与维护分开。browse返回每个资源的edit/activate/stop能力，页面据此展示；HTTP以当前业务权限再次收窄；命令独立复核资源归属并由原RLS阻断。例外管理只列当前精确space/workspace所有且可管理、可发布的库；公共可读库不能因通配操作资格进入维护目录。

身份失效指向同身份登录；授权变化刷新当前权限；发布/来源/索引变化清空旧结果并提供读取或合法重建；外部结果未知禁止再次调用，先核原调用。任务状态中文显示，暂停/失败分开，按钮按当前状态和实际动作授权。

## 数据与发布

无新表、DDL或双写；现有155表。DS固定9.0.7。仅Karda，不改平台或Ontos。整板块验收与发布见工作计划256，保留项不以夹具代替真实条件。
