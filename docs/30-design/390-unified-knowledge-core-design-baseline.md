# 统一知识核心详细设计基线 v1.0

日期：2026-11-29。架构依据：已采纳ADR-004。状态：本轮设计基线已定义，物理DDL/索引/RLS脚本须在T1实现时按本文映射评审并验证；不是已实现数据库。370定义产品意图，380记录取舍，本文定义落地约束，220定义批次，221定义验收。

## 1. 不变量与领域边界

唯一知识库模型、唯一生产/审核/发布状态机；平台与租户均可多库。资产归属、维护团队、消费受众、调用计量互不替代。平台公共有效发布默认对可信平台租户/智能体开放，缺挂载或授权行不拒绝；维护须显式授权，私有内容不因联合维护/组合公开。PG为权威，图/检索/对象访问均先通过同一权限判定。不得保留长期public_*后端或平台伪造workspace。

模块依赖：身份适配→授权判定→范围化Application Service→领域Repository；生产、审核发布、服务和配置分别依赖其公开接口。页面不得直接查业务表，worker不得绕过命令和授权直接更新发布状态。已有成熟实现按能力迁入，不全部重写。

## 2. 资源与关系模型

以下为逻辑实体，现有表优先演进，不因名称不同新增同义表。所有主键稳定，历史不以当前展示名作关联。

| 对象 | 主要字段/引用 | 约束 |
|---|---|---|
| KnowledgeSpace | id、kind(platform/tenant)、productCode、tenantRef、state、revision | platform不填tenant/workspace；tenant必须真实tenantRef；workspace范围在库/授权引用中体现 |
| PrincipalRef | realm、subject | workforce/customer/service明确；非新账户库，不保存密码/令牌 |
| Team | id、spaceId、名称、kind、state、revision | 运营团队是platform空间团队；租户团队在tenant空间；不假定团队必等于workspace |
| TeamMembership | teamId、principalRef、职责、state、revision、authorityRef | 平台当前资格/租户成员资格为上限；本地分工不能恢复被撤销身份 |
| KnowledgeBase | id、spaceId、责任teamId、workspaceRef?、privateOwner?、名称、state、revision | 责任团队必须属于归属空间；租户workspace须匹配tenant；平台库无伪造workspace；可有多个协作团队 |
| Stewardship | kbId、teamId或principal、动作集、受控内容范围、有效期、state、revision | 对象二选一；跨空间维护关系须显式邀请；授权不能转授超过自身上限 |
| TypedContent/Revision | kbId、稳定内容ID、不可变revisionId、类型、正文或对象ref、hash、作者/团队、来源引用 | 来源/文档/事实/实体/关系/证据维持类型约束；复合FK绑定kb/space范围；草稿head以CAS指向revision |
| Review | kbId、候选清单hash、审核者、结论、policyRevision | 绑定实际内容/目录/权利快照；非作者审核；变更后旧审核不能发布 |
| Release/ReleaseMember | kbId、generation、manifestHash、精确内容修订/来源许可/规则/Schema引用 | 已发布不可变；发布head和资格状态独立，撤回不删除历史 |
| PublicationPolicy | kbId/release、audience、权利/消费动作、时效、例外修订 | audience=platform_all为公共；租户默认私有；公开必须经披露审核 |
| CollectionVersion/Member | 集合id、版本、组成kb/service、固定/跟随意图、用途 | 解析时生成精确release清单/指纹；不拷贝事实；循环服务引用拒绝 |
| Service/ServiceVersion | spaceId、配置修订、组成集合/库、能力、activeVersion | 不再强制workspace所有；tenant服务仍遵循工作区权限；publicLibraryIds旧分支退役 |
| PolicyException | subject selector、资源、动作、effect=deny、时效、reason、revision | 首期使用明确主体/租户/库/服务；不支持任意脚本或JSON路径授权 |

“全部平台资产”的通配授权只覆盖product空间，不覆盖所有租户。新增库是否进入团队维护范围按显式product范围或库列表定义。资产所有权转移不是普通UPDATE，走独立命令、影响预览和审核。首期不实现跨空间所有权转移，不妨碍跨团队维护。

## 3. 内容、审核与发布状态

工作内容：draft→submitted→approved/rejected；编辑产生新修订，已审快照不被就地改写。生产任务queued→running→succeeded/failed/paused/cancelled，租约/attempt/输入版本围栏均保留。任务成功只生成待治理产物，不自动发布。

发布流程：验证内容/来源权利与Schema→审核精确候选manifest→冻结release→构建所需投影→核验就绪→CAS激活head。状态staged/building/ready/failed描述交付过程，active/withdrawn描述可消费资格，不混用为一个枚举。投影失败不替换旧有效head；权威撤回立即拦读，投影清理异步。

发布manifest采用规范化排序/序列化和hash；保存组成的revisionId/hash、来源定位/权利、Schema/规则版本、审核ref。实际hash算法及规范沿用现有稳定契约，变更需版本标识。来源更新不必等于许可撤销；撤销/过期/强制安全策略压过所有历史固定版本。

## 4. 授权接口与数据防线

服务端接口语义：authorize(actor,action,resource,consumerContext)→allowed/denied/unavailable、reasonCode、精确可访问资源/动作、authorityStamp。unknown和unavailable都不可放行，但界面分别提示。actor由session/token适配器产生，不相信body中的space/tenant/team/agent作为身份。

维护关系与当前team membership求交；平台Owner自动权限仅人员角色管理。内容维护动作覆盖库/来源/生产/编辑/审核/发布/图谱；消费动作覆盖发现/检索/事实证据/图谱/上下文/原件/导出；产品配置、团队授权、服务策略各有独立权限。精确代码目录在T1映射表冻结，未知码拒绝。

Repository入口必须接收已核验的Scope对象，无默认全库构造器。SQL/索引/对象/图展开、计数、导出和缓存同一范围。后台执行重新求值当前资格；外部请求前限制披露，返回落库前核验授权与输入版本。

RLS：运行服务非table owner且NOBYPASSRLS，业务表明确策略并FORCE适用表；迁移角色独立。每个DB事务SET LOCAL可信上下文，缺上下文拒绝；COMMIT/ROLLBACK/异常/池复用均不得串范围。策略避免递归，授权必要表与知识正文表区分。公开读取只能见有效公开release成员，不因public标识读到draft；写策略限制维护范围和动作，不只允许space匹配。

应用授权仍为主要业务判定，RLS防查询遗漏，不宣称可阻挡被攻陷的同权限服务进程。实际Prisma事务/连接池/worker和RLS需隔离PG测试，不能以源码存在策略代替验证。Jena命名图不是授权机制，输入图先限定当前有效且可用集合。

## 5. 团队协作与公开权利

贡献模式与直接维护模式均复用生产核心。贡献提案保留baseRevision及作者/团队；合并时CAS，冲突不得丢弃；邀请有目标库/范围、动作、有效期、邀请方和接受记录。团队负责人只能安排受邀权限内的人，不获得更高权限。发布者/审核者必须具当前权力，按实际作者排除自审。

责任团队负责发布治理，可多人承担职责但不能无责任主体。团队退出停止未来维护和在途提交，贡献历史保留；单独来源权利撤销走发布阻断，不等同合作退出。私有原件/摘录/证据指针公开须显式披露审核，不能只检查展示文本。

平台公共默认开放是受众默认，不自动产生版权许可。发布清单说明可分发字段、摘录、原件、导出能力；受限原件不通过其他接口/对象URL绕过。tenant资产可对精确版本公开，不要求复制为platform资产；公开审核和职责明确，资产归属不变化。

## 6. 多库服务与一致性

调用时集合解析成ExecutionManifest：选中库/精确release、source资格stamp、策略/配置revision、消费者范围和预算。跟随当前可形成新的执行manifest；固定版本也检查当前撤回。开始执行与最终返回都核验，变化则明确冲突/重试，不把不同版本拼成一个自称一致的响应。

公共已发布库缺grant/租户binding时可用；显式限制收窄。tenant私有组成必须有真实用户/工作区权限；公共服务不能包含未公开私有组成，名称/摘要也不泄露。服务链DAG及深度/预算限制在实现时复用已有上限并文档化，不给任意递归执行能力。

结果保留kbId/releaseId/contentRevision/evidence/source定位，不因多库组合抹掉冲突。实体融合另走显式映射/审核。检索范围是任务选择，默认开放不意味着每次全库扫描。缓存键绑定执行manifest与消费者私有权限，不能只按query或产品角色。

## 7. 配置与外部适配

ConfigRegistry每项声明schema、scope、default、overrideAllowed、mergeOperator、consumer、生效时机。effective值返回来源和版本；未声明覆盖运算不得任意JSON深合并。产品强制值收紧租户，产品默认不覆盖合法租户覆盖；个人显示偏好不成为租户策略。新配置必须接真实执行点才可上线。

KnowledgeContext明确actor、资产space/kb、maintenanceScope、consumerContext、effectiveConfig、accountingScope；不能把归属workspace用作调用扣额workspace。Atlas/Accounts/Arda/Jena复用已验证接口，缺运营费用/可信Agent实例协议单独列外部阻点，不能伪造workspace或权限。

## 8. 旧设计修正与退役矩阵

| 旧对象/假设 | 目标修正 | 完成批次 |
|---|---|---|
| knowledge_base强制workspace | space归属＋真实tenant/workspace受控关联 | T1 |
| public_library/artifact/job独立核心 | 统一KB/TypedContent/任务；旧读写不再独立执行 | T1核心、T2全流程 |
| public_release与semantic_release各自一套业务发布 | 统一业务release/manifest；语义release变精确投影/兼容引用，不保留第二发布权威 | T1定义、T3完全退役 |
| workspace service＋publicLibraryIds分支 | 统一space-owned service引用 | T1结构、T4消费切换 |
| public_binding opt-in/caller白名单默认拒绝 | 默认开放＋显式例外，旧未列入不等于拒绝 | T4 |
| ops role及tenant role在多个守卫散落 | 当前身份适配＋统一策略服务；不合并身份权威 | T1/T2 |
| ops_product_settings等于全局产品设置 | 旧字段保留运营专用，按注册项新增产品/租户分层 | T5 |
| 运营简陋长页 | 标准Shell和同一知识组件、独立运营管理板块 | T2 |

T1交付统一资源与最小内容/发布闭环，T2接完整生产工作流，T3完成协作/审核发布的全部语义替换，T4切换所有消费。每个能力切换后旧独立写路径立即停用，未迁模块要显式保持待迁状态，不通过双写“同步”维持长期双核心。到T4结束，public_*独立业务分支及隐式旧策略均不得仍为生产后端。物理表删除与业务停用分开，删除前有精确清单和授权，不为删表增加运行时依赖。

## 9. 设计冻结与变更控制

本基线冻结领域语义、依赖、状态和隔离不变量；T1开工前必须完成逐表/逐API/逐权限及RLS映射附件，禁止边写代码边临时猜公共/私有语义。物理DDL仍走baseline/incr/column-lock/Prisma一致性和正常发布门禁。

重大改变（双核心长期保留、默认变拒绝、平台伪造租户、Owner获得全数据、图数据库作第二真值）需新ADR。正常字段/索引细化在批次设计登记，不重复向用户申请每个实现细节。零知识迁移负担不授权全库重置或删除身份、授权、审计、集成记录。
