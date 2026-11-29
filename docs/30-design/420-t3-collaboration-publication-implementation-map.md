# T3 共建与发布治理实现映射

2026-11-30：用户批准225全板块，实现中，未验收上线。

- 复用knowledge_team/membership/stewardship：团队绑定真实home workspace；成员以当前本人身份接受邀请，不根据名字/邮箱伪造人员。创建者为manager，manager不能超出正式产品业务能力和协作上限。新增权限映射：团队/协作管理使用library.manage或客户data.write上限，再求团队manager；披露授权使用发布权限、披露审核使用复核权限；Owner不自动拥有以上动作。
- 跨空间目标库只能通过已接受、有效期内的显式协作关系解析。保持actor home身份/tenant/accounting，事务asset scope是目标KB；DB前后当前身份核验和协作关系版本核验；受限内容RLS与对象/任务围栏一致，贡献模式不直接写主干内容。
- 新的提案是统一类型候选变更清单，绑定base版本、原作者/团队及来源定位。原子CAS合并到唯一revision核心，provenance保持实质作者；冲突保留，不自动覆盖。提案不进入发布投影。
- 结构化来源许可与披露审核绑定精确manifest，缺许可默认不能公开；公开只保存批准载荷，证据依赖及元数据闭包先校验。原件/视觉/导出独立能力不从rights文本推断。
- 同人独立审核仅依可信realm/subject；缺跨realm person链接时拒绝混合作者域的独立审核，等待正式契约，不以姓名/邮箱自行合并账户。
- 单一knowledge_release继续权威，T2投影/CAS重用；public/semantic旧发布路径逐一封闭。公共目录是治理端获准范围的精确载荷，跨租户/Agent消费T4。
- 所有新增表/列同步baseline、incr、column locks和Prisma；新建/升级重放和真实PG负例在阶段末集中验证。真实UI/390px/#409/平台758和Feishu待验继续登记。

知识变更提案物理名knowledge_change_proposal，历史knowledge_contribution是旧智能体投稿记录，保留历史、旧独立写入口继续停用；新提案为修订变更清单，不成为第二份事实或发布权威。旧团队如缺负责人，需当前具library.manage/data.write上限的既有成员在页面显式认领，且仅在无活跃负责人时成功；迁移不自动分配生产角色或负责人。

## 实际模块映射

| 能力 | 落点 |
|---|---|
| 团队/成员/认领/邀请接受/主动退出 | collaboration.ts、team-panel.tsx、0056受限元数据/资格/接受函数 |
| 跨空间范围 | repository.ts、core_library_admitted/core_collaboration_access、内容/原件/任务/版本RLS；事务前后成员与邀请共享锁 |
| 贡献/差异/原子合并 | contributions.ts、knowledge_change_proposal、command-receipt.ts、governance-panel.tsx |
| 真实作者链 | provenance.ts、knowledge_revision_provenance；service.save及production-store.putRevision共同记录 |
| 结构化许可/披露闭包/审核 | publication.ts、source_license/disclosure、共享披露表单及实际公开预览 |
| 单一发布/资格拦读 | service.manifest/publish/readRelease、production-worker激活前资格核验；public_payload与disclosure_id绑定统一release |
| 多库目录/撤回/审计导出 | catalog.ts、共同HTTP适配及workspace；原件键/凭据/私有revision指针不进入公开载荷 |
| 角色范围登记 | operations.roles仅调用平台库ID存在性布尔函数，不因配置角色获得私有知识读取权 |

旧api/kb及operations旧公共写入口维持已退休状态，无恢复独立发布；semantic/public历史表不删，不增加双写。T4消费方适配单列，不以旧链路暗中消费新公开载荷。现有规则未启用时manifest.rules明确为空，Schema和实际投影参数进入规范manifest/v2，未新增Ontos功能。

提案专属文件：proposal-input.ts保留专属对象键/字节/hash、原生解析版本与定位，在短事务外解析，重传恢复、排除但不删原件；仅author/责任方可核对。合并通过输入hash核验后关联统一source_asset/snapshot，不提前写主干或生成第二套公开事实。core_storage_used计入尚未转正式asset的提案原件，不因外部PUT结果未知丢失计量。
