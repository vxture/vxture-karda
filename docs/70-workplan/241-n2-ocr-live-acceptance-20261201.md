# N2 扫描PDF识别真实验收

状态：修复已编码，待阶段CI、上线与真实OCR。N2仍未整体完成。

## 范围与完成标准

- [x] 单独创建OCR扫描识别验收库，虚构资料不进入公开法律库。
- [x] 创建单页纯图片PDF，70274字节，无文字层；页面含中文、123.45、日期、编号。
- [x] 经前台上传并保留原件；原生解析source_extraction_refused，来源占位保留。
- [x] 修正OCR仅依赖原生快照的死路：从精确同源同修订的上传任务回取原件及上传确认的有效性；未确认有效性、其他库或修订不可借用。
- [x] 默认Atlas chat/vision端点，固定模型可选，返回必须含实际模型；保留显式模型一致性校验。
- [x] 定位库切换治理残留：GovernancePanel和ProductionPanel同级React key重复，改为组件前缀加库ID。
- [x] 5项OCR定向测试通过；新增PG扫描原生失败接续、当前有效性、页1、跨库/未确认拒绝断言，待CI执行。
- [ ] 阶段CI通过、合并上线；实际前台重复切库确认无残留。
- [ ] 前台创建OCR任务并通过正式执行授权触发一次真实识别。
- [ ] 核对中文、123.45、编号、日期、page=1与原件一致。
- [ ] Atlas结算、Storage库存及Karda×stable成本主体核对；未知费用保持待确认。
- [ ] 飞书增量同步。

## 保护边界

扫描前的Source awaits parsing不是识别结果，继续作为未知有效性阻断发布。只有上传时已确认且与当前来源精确匹配的原件可接续OCR；不从用户手填内容构造识别结果。不改平台侧、不猜测模型图像能力、不自动重放未知外部调用。

## 批次总览

架构/T1–T5/N1软件已交付；N2进行中；N3最小公开消费已通过、正式机器客户端待验；N4政府采购最小历史法规库已发布、持续内容运营未完成；飞书既有联合记录已同步，本轮增量待同步。

## 阶段工程与库存证据

PR437已合并1c361da925016e1abb578459e24a70405eb1ca76；分支CI46597628119/扫描46597627980、主干CI46598176050/扫描46598176157通过，1280应用+7Java零失败零跳过；v0.12.83部署46598668709进行中，无DDL。

只读生产证据：验收库4fd0f7e8-561a-4e6f-ae2c-e3af68984604，原生解析任务e3d20772-4e27-4d44-8250-22627eff6346失败source_extraction_refused，上传validity=current仍保留；原件70274B，本地与平台confirmed库存71482B、pending=false/attempts=0/error为空。07:18:43Z确认，运营stable主体。实际OCR未调用，浏览器当前授权核验临时unavailable待重试。

## 正式上线与首次真实调用结论（覆盖前述待上线状态）

v0.12.83/1c361da9部署46598668709成功，health/ready均200，db/redis/storageConfig/jena均ok。实际前台默认OCR任务486a4836-168d-4cc6-8d3a-58ea40fa93bc已创建并被后台领取，调用501da5c0-d388-489d-86dc-f6b6a4673220仅一次，execution44eb1e2e-e38e-49ff-acec-e2540503ef1f，Karda×stable成本主体60a65bad-6ce5-4940-96d0-f265a662b340。

Atlas日志chat/vision实际deepseek-v4-flash、error、982ms、tokens/货币成本未返回；对应outbox.fact=NULL且未投递，平台原调用为已预留/费用待确认，页面总预留51.199744 ai.credit。Karda准确暂停core_external_outcome_unknown，未重放、未构造文本或新来源修订。OCR文本/页码验收仍未通过。

专项[Atlas#152](https://github.com/vxture-foundation/vxture-atlas/issues/152)已创建，已同步[平台#758](https://github.com/vxture-platform/vxture-platform/issues/758#issuecomment-7304451562)。需上游核对视觉路由能力和原调用失败终态归集；不改平台配置或人工改账。

实际浏览器v83在法律库展开披露后切回OCR库：旧组件立即移除，当前治理仅含虚构扫描来源，无旧法律审核回执、来源选择或预览残留。跨库页面状态修复已验。

## 向量与实际Jena独立验收

同一N2验收补充：真实向量调用也失败，存在相同终态结算空缺。

- task_id 1bd4e2af-5d74-426f-be8b-f70a662385ba
- request_id/call_id 0314cbec-93d0-4e12-816b-288b8197cf8e
- execution_id 002c8701-02de-4456-9046-a14f03715592
- /v1/embed，显式模型embedding-3，仅1条reqlog，status=error，latency_ms=932，tokens/vector_count/vector_dimension未返回。
- 对应operations_outbox.fact=NULL、delivered_at=NULL；Karda暂停core_external_outcome_unknown，不重放。

请连同OCR核查提供方错误原因及原调用终态归集。Karda未改平台配置或账单。作为隔离验证，同库新修订只启用Jena，真实生产投影任务7a344366-e434-446d-abb4-f25a312b5eb2 done，发布d1073376-7f32-4106-a7d8-8173df746823 ready/active、页面精确检索通过；故本地语义发布流程已取得独立通过证据，向量失败仍保留。

本轮实际Jena仅为最小来源节点的真实校验/发布/查询通过，不等同复杂本体规则或多跳SPARQL验收。OCR/向量均未通过，不重复调用。阶段文档最终增量本地保留，随下一功能修复提交，避免文档专属全量CI；飞书本轮增量待同步。

## 后续状态

飞书本轮增量已保存并重载确认（DQJ7顶部N2后续验收增量）。周期库存15:36、15:56、16:01确认71482B，待报0。390px执行页与匿名边界验收见242；OCR/向量原调用未恢复，上游终态仍缺。
