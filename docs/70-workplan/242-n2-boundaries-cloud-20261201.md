# N2 异常门禁、周期库存与云文档验收

日期：2026-12-01。当前生产v0.12.83/1c361da9，本轮不修改业务源码、不部署、不新增模型调用、不重跑全量测试。

|验收项|结果|证据/保留项|
|---|---|---|
|OCR/向量终态复查|未完成|Atlas#152尚无处理回复；两个execution outbox fact及delivered仍空，任务attempt均1、paused，未重放|
|周期存储|通过最小范围|15:36→15:56→16:01自动采样确认；71482B，pending=false/attempts=0/error为空，无手动恢复|
|390px执行中心|通过本页范围|document.scrollWidth=390、body=390、innerWidth=390；任务ID和调用查询可显示|
|未知调用门禁|通过|OCR原调用查询为已预留/实际用量待返回/费用待确认；执行当前任务及核对准备重试禁用；未点击恢复或授权|
|匿名API/页面|通过所列路径|/api/operations/execution、/api/operations/knowledge-core、/api/knowledge/core均401；/operations/execution返回307到运营门禁|
|员工/租户会话隔离|部分通过|员工已登录可读运营页；租户工作台进入独立门禁，正常SSO进入Accounts登录页；未伪造/复制员工身份|
|租户双端业务/退出/普通成员|待登录/待真实身份|租户会话缺失；未声称真实跨身份拒绝、权限撤销或双端退出已通过|
|飞书增量|完成|DQJ7文档顶部N2后续验收增量已写入并重载确认；覆盖旧#434/#435、实际Jena及库存旧值，历史正文保留|

## 上游原调用

OCR task486a4836-168d-4cc6-8d3a-58ea40fa93bc，call501da5c0-d388-489d-86dc-f6b6a4673220，execution44eb1e2e-e38e-49ff-acec-e2540503ef1f。向量task1bd4e2af-5d74-426f-be8b-f70a662385ba，call0314cbec-93d0-4e12-816b-288b8197cf8e，execution002c8701-02de-4456-9046-a14f03715592。平台页面总预留51.225343 ai.credit；实际与货币费用未知。

[Atlas#152](https://github.com/vxture-foundation/vxture-atlas/issues/152) / [平台#758](https://github.com/vxture-platform/vxture-platform/issues/758) / [飞书验收原件](https://vxturestudio.feishu.cn/wiki/DQJ7wEy5WiZ6HSk1pmFcc9eKnQc)。

## 批次

- [x] 架构、T1–T5软件交付上线。
- [x] N1软件上线。
- [ ] N2整体：OCR/向量终态与成功识别/嵌入、货币费用、真实普通成员/租户双端验收仍待完成。
- [ ] N3整体：最小公开消费通过，正式机器客户端待验。
- [ ] N4整体：最小政府采购历史法规已公开，持续内容运营未完成。
- [x] 飞书本轮增量保存并重载核验；最终结果后续追加。

文档本地增量随下一功能修复选择性提交；不为本轮文档触发重复全量测试。

## 运营重新登录后复核

2026-12-01用户确认运营登录。IAB35真实读取产品全部调用共4条：Atlas抽取已结算、Runos1call已结算；OCR/向量仍各1条预留，费用均待确认。总预留51.225343 ai.credit。费用汇总2026-11-30原始7607token/0.971064credit/待确认1条；2026-12-01原始1call/待确认3条；未知币种金额未记零。库存自动确认进一步更新至16:26:22，71482B、待报0。Atlas#152仍OPEN无新处理回复。运营登录不能替代租户登录；IAB28仍在customer Accounts登录页。未新增调用、授权、角色或配置变更。
