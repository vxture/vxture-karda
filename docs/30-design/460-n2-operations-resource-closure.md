# N2 运营资源执行与知识来源闭环

日期：2026-11-30。状态：PR428已合并，0060迁移成功，v0.12.78部署及线上基础核验通过；Storage M3继续实施。

## 已实施边界

沿用 Accounts 返回的 Karda 产品 × 环境成本主体。员工当前身份或任务专用授权换取执行票据；不构造租户 workspace，不持有 Atlas/Runos reporter 凭据。

- Atlas：现有 OCR、知识抽取、发布向量生产使用 aud=atlas、tool:atlas、ai.credit。
- Runos：新增 capability 持久生产任务，使用 aud=runos、tool:runos、runos.call。仅接受明确固定版本的 connector，同步且 riskLevel=read；技能分发、执行器和有副作用操作不在来源采集入口执行。
- Storage：仍显示当前授权知识库可见原件登记量，包含未确认写入、投稿附件并按物理对象去重。它不是全产品账单，也不是剩余额度。平台主干工作区 gauge 契约不能用于运营成本主体；正式运营上报协议尚待核对。

## Runos 调用与持久性

服务端配置 RUNOS_BASE_URL；仅向该可信网关的 /v1/mcp POST JSON-RPC tools/call，不接受浏览器指定网关。先调用 runos_resolve，核对精确版本、connector、admitted/stable 状态、只读同步操作，再调用 runos_invoke。task_id/call_id 在 MCP params._meta.vxture 中与执行票一致。Runos 内部回执调用标识与产品签名 call_id 分开保留，不混用。

调用前持久化 calling 检查点，保存 executionId、costSubjectId、environment、能力/版本/操作和调用起始时间；成功后保存原结果。失联、异常响应或提交失败保留检查点，不由普通恢复/重试再次收费。人工核对原调用平台结算记录后才能授权新调用。取消、权限或配置变更会阻止迟到结果提交；Runos 单独负责已派发调用计量及结算，Karda 不重复上报。

正文按人工填写的字段路径提取，范围 1–500000 字符；输入参数上限 32KiB，网关响应读取上限 4MiB。来源使用统一 content/revision/snapshot，初始有效性 unknown。必须人工核对权利和有效性，再进入原有候选、独立审核、披露、发布与公共服务流程。采集不自动确认来源或发布。

## 权限与入口

新建和提交采集结果同时要求运营生产、来源、编辑权限；不向 customer 或协作贡献身份开放本产品运营计费入口。后台仍复核当前业务角色及 Accounts 任务授权。任务授权 audience 根据任务类型确定，禁止 Atlas 票据跨资源调用。任务页链接到执行/费用页；执行页按 task 定位，知识页按 id 定位；切库清空历史选择，子面板重建。

## 验证与未确认项

已通过阶段 TypeScript 检查与 7 项票据/协议定向测试。真实 PG 回归已通过采集→unknown 来源→阻断未确认加工、完成任务幂等、失联后恢复不得再次调用。最终阶段CI46396597656/扫描46396597444、主干CI46397332475/扫描46397332547全部通过，1268应用+7Java零失败/跳过。0060迁移46397943718验证155表，部署46398340959进行中。尚未进行真实 Runos 生产调用、员工和390px业务验收；Karda 非敏感生产集成文件已配置官方文档地址 https://runos.vxture.com，匿名 MCP POST 返回401；尚未部署此配置或验证实际授权调用。飞书自动化 service_info 超时，未读取更新文档，也未同步本批结果。N2 仍未整体验收。

更新：飞书服务后段恢复，M2-local正式Storage协议已读取，适配见470。先前未读契约的判断仅为当时状态。v0.12.78已部署成功，真实员工/390px/费用未验收。
