# T1 实现映射冻结 v1

2026-11-29：T1.1–T1.6＋R1/R2 已获用户整体批准。状态：实施中。

## 物理模型

复用 karda_kb.knowledge_base 为唯一库锚点，workspace_id 可空，仅平台 space 可空。新增 knowledge_space、knowledge_team、knowledge_membership、knowledge_stewardship，稳定引用现有 workforce/customer 主体；不新建账户系统。历史租户库根据现有 provision app_instance 真实 org/workspace 映射回填，无法核验归属则隔离待处理，禁止猜测 tenant。

新增 knowledge_revision 保存不可变、有类型修订：source/document/fact/evidence/entity/relation 各自结构受校验；knowledge_content 是稳定身份/head，revision 持正文、来源修订/定位、实体关系字段，扩展字段不能代替类型约束。复合 FK 绑定 space/kb/id，来源指向精确修订。已有旧 document/assertion 等内容仍是待 T2 接入的历史能力，非复制到新的公共副本；切换清单逐项标识。

knowledge_review 绑定候选 manifest hash；knowledge_release/member 固定精确修订，knowledge_release_head 管当前资格，撤回不改 release。knowledge_command_receipt 提供范围/主体/请求/指纹幂等，knowledge_audit 追加审计。任务/服务保留现有成熟实现，待 T2/T4 接入统一范围。

## 命令/API

/api/knowledge/core（客户）与 /api/operations/knowledge-core（员工）调用同一命令和 Repository：overview/detail/create/rename/archive/save/submit/approve/reject/publish/withdraw/release。两域 independently resolve current identity；请求参数不能创建身份。最小编辑器两域复用，保持门禁。

## 授权和隔离

workforce：Accounts 当前关联→现有显式 ops role grants；Owner 仅人员管理。customer：当前 session→userAdmission→现有 product permissions＋库工作区/私有拥有者。space tenantRef 必须来自 verified activeOrg；平台无 workspace。团队引用不替代当前外部资格。显式团队/维护授权按库范围收窄，受控 repository scope 无缺省全库。

RLS 新核心表 FORCE；非 owner NOBYPASSRLS 的 karda_svc，transaction-local actor/space/kb/动作上下文；read scope/write scope 分开，缺上下文拒绝。内容作者/审核主体使用 realm+subject。已发布版本读取不暴露草稿；外部 public default-open 消费切换仍在 T4。

## 切换

公共手工库/内容/发布入口切换同一 knowledge_base/revision/release；旧 public 自动加工暂停待 T2，旧分发目录只保留既有历史待 T4，不接受新旧发布并写。旧 public_* 历史不物理删除，不重置身份/授权/审计/平台契约。旧 tenant 全生产能力待 T2 接入，不能用本批最小闭环宣称全加工完成。

## 验收

223 V01–V12、221 A01–A05/A26；实际 PG/Prisma/worker 事务与真实外部界面分开记录。无测试结果前不标通过。

## 当前物理清单与范围说明

新增12表：knowledge_space/team/membership/stewardship/content/revision/review/release/release_member/release_head/command_receipt/audit；knowledge_base新增space_id/responsible_team_id/core_revision，workspace_id可空。0054增量、baseline、98权限及Prisma同步。成员/维护结构提供责任归属，当前业务权限仍以已有显式角色及当前平台资格为权威；跨团队邀请与维护授权编辑在T3。

当前阶段旧tenant数据未自动回填：缺少逐库真实tenant确认不得以workspace猜租户，新建统一库由当前核验身份建立真实归属。已有space_id为空的legacy库是T2历史范围，新核心范围仅包括space_id非空的统一库；现有legacy查询仍按旧守卫运行，不能把本批RLS证据称为全部旧表已纳入新策略。公共旧写入与旧调度已停用，历史目录和查询待T4，所有待迁能力在交付说明中列出。

实现入口：kb/core/{contract,repository,service,http,workspace}；两域API调用同一service。新租户入口/knowledge-core，运营入口/operations/knowledge。两入口共用组件，API分别从当前customer或workforce身份生成范围。
