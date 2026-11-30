# N1 运营执行与计量贯通实现映射

2026-11-30。软件已上线v0.12.77/95b505c2；1264应用＋7Java集中验收通过，0059迁移及部署成功。真实业务/费用保留项见230。基线390/400–440保持；不新增独立知识后端或账务系统。

| 层 | 实现 | 责任 |
|---|---|---|
| Accounts | operations/lib/execution-client.ts | 现有四项运营配置；产品UUID/环境严格绑定；员工/任务凭据二选一；执行票RS256/JWKS验证及task/call/act/subject约束 |
| 原生生产 | kb/core/production-worker.ts、operations-model.ts | OCR/抽取/向量化；先实时准入与换票，再持久calling，最后Atlas；确认结果持久化，未知不重放 |
| 任务授权 | kb/core/execution.ts | 创建意图先提交；固定远端幂等key/期限/授权版本，丢响应可恢复；仅owner能授product_service（平台裁决）；撤销先暂停本地，后台持续验证平台任务授权及本地业务角色 |
| 后台 | kb/core/runtime.ts | 显式product_service脱离员工RP会话运行；只限已绑定任务和知识库；其他任务沿用当前会话委托；绝不伪造workspace |
| 查询 | api/operations/execution、execution-http.ts | 同源写保护、实时员工与产品关联、作用域业务权限；产品费用全量需audit.read；单任务需原库权限；不输出票据、授权凭据和成本责任账户 |
| 管理 | operations/execution | 就绪/额度、原件登记量、任务授权/撤销/暂停/恢复/取消/手动执行、按任务或产品查询及分页、明确确认新计费调用的恢复 |
| 存储 | kb/core/storage.ts、storage/gauge.ts、0059 | 沿用共享storage.bytes水位/精确回执及同一锁；新来源/投稿/旧对象按object_key去重；含不确定PUT/排除原件；投稿按目标资产所有者归属，合并不重复计量 |

## 不变量

1. Atlas独占模型用量报告、预留、派发和结算；Karda不调用reporter端点，不用AI信用额度表示人民币。历史karda.ingest仅来源接入次数，不是模型计费；未获新退役契约前保留原有上报，不制造账务口径。
2. 产品与租户、stable与beta严格分离；公共知识默认开放不变。执行额度不作为公共知识阅读的订阅门禁。
3. 未知调用不能靠普通retry清除calling；需要完整平台明细核对原call，全部额度和费用确认，并显式同意新计费调用，才生成新的callId。会保留原调用审计记录。
4. 产品后台任务受平台明确任务授权、有效期、实时通道/撤销和本地当前业务角色共同限制；不把平台owner隐式提升成内容权限。取消阻断后续步骤及结果提交，不伪称已撤销远端已派发费用。
5. 金额未知为null，额度/计量未就绪清晰展示。停用执行通道仍可读历史。物理保留量含不确定写入，未授权清理不释放额度。

## 数据库与发布

0059只新增/更新受限聚合及调度函数，保持155表、无数据清空、无Prisma模型变化；baseline与98锁同步。按固定SHA执行db-init，再发布。平台B正式开通由平台团队完成；Karda发布无需修改平台配置。

## 正本与验收

[平台API](https://vxturestudio.feishu.cn/wiki/H1SswJnHyitBhgk6egVcV0Rxngc)、[N1清单](../70-workplan/230-n1-operations-execution-metering-20261130.md)。实现交叉核对平台PR764及Atlas主干；接口正式发布、真实员工任务授权、OCR费用和账单核对独立待确认，不能由fixture替代。
