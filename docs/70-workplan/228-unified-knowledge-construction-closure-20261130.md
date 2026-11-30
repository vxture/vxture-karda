# T1–T5 建设收尾与待确认事项

> 2026-11-30最终同步完成：用户恢复飞书登录后，总索引、04批次、05验收、06 T1最终状态已更新并刷新验存；新增[07 T1–T5建设交付与待确认事项](https://vxturestudio.feishu.cn/wiki/NrJXwY8LKimtHRk9WtQcOGPEnnb)，标题、正文开头、U09/U11及末尾已刷新核验。此前工具故障与“待同步”描述均为历史，当前飞书交付同步已完成；真实业务/外部待确认项保持开放。


日期：2026-11-30。结论：五个建设批次的软件均已上线；未确认项登记保留。当前生产v0.12.76/d6415affcc07e77994b78c364803cd2ad6f1af84。本次仅文档收尾，不变更代码、数据库、生产配置、账号权限，不启动软件全量测试或部署。

## 1. 批次最终清单

| 批次 | 软件状态 | 发布及依据 | 真实验收 |
|---|---|---|---|
| 架构与详细设计 | 完成 | ADR-004 Accepted；390 | 架构采用与功能上线分开记录 |
| 飞书关键文档 | 总索引/04/05/06已更新，新增07 | 222登记及07云端正文 | 2026-11-30刷新验存通过 |
| T1统一核心与隔离底座 | 完成/上线 | v0.12.70，PR414/415；223/400/650 | 员工/客户真实操作待验 |
| T2统一生产与双端工作台 | 完成/上线 | v0.12.71，PR416；224/410/660 | 真实UI、连接器及费用待验 |
| T3共建与发布治理 | 完成/上线 | v0.12.72，PR417；225/420/670 | 真实共建/审核、跨realm关联待验 |
| T4默认开放与智能体服务 | 完成/上线 | v0.12.75，PR418/419/420；226/430/680 | 正式Agent、真实租户/UI待验 |
| T5配置分层治理 | 完成/上线 | v0.12.76，PR421/422；227/440/690 | 双端真实配置操作待验 |

剩余软件建设批次0。工程交付完成不等于全部真实业务验收关闭。T1–T4包含在当前累积生产版本中，历史版本号用于定位各批首次软件交付。

## 2. 最终工程证据

- PR：[421](https://github.com/vxture/vxture-karda/pull/421)、[422](https://github.com/vxture/vxture-karda/pull/422)。
- 最终分支[CI46340403866](https://github.com/vxture/vxture-karda/actions/runs/46340403866)/[扫描46340403878](https://github.com/vxture/vxture-karda/actions/runs/46340403878)，主干[CI46340858273](https://github.com/vxture/vxture-karda/actions/runs/46340858273)/[扫描46340858343](https://github.com/vxture/vxture-karda/actions/runs/46340858343)通过；1259应用+7Java零失败/跳过。
- [0058迁移46341326194](https://github.com/vxture/vxture-karda/actions/runs/46341326194)成功，固定最终SHA，155/155声明表。
- [部署46341516381](https://github.com/vxture/vxture-karda/actions/runs/46341516381)成功；[Release76](https://github.com/vxture/vxture-karda/releases/tag/v0.12.76)。
- 线上health/ready200，版本/SHA匹配，db/redis/storageConfig/Jena均ok；双域配置API匿名/伪造401，客户配置页Accounts returnTo、运营settings独立门禁、RSC重定向通过。两项初始连接超时定点重试通过，未忽略失败。
- v0.12.73应用部署前主动取消，不能记作上线；v0.12.74已上线，入口/错误码补修后v0.12.75为T4交付版。PR421首次main因MavenCentral429在应用测试前失败，最终PR422/main检查通过，不把失败运行记作成功。

## 3. 未确认事项登记

| 编号 | 状态 | 内容与软件事实 | 关闭条件 |
|---|---|---|---|
| U01 | 待真人验收 | T1–T5平台/租户完整业务流；自动PG场景已通过 | 使用正式员工/客户身份逐批执行并记录结果；不新增生产授权作假 |
| U02 | 待真人验收 | 双端桌面及实际390px；品牌既有单页证据不代表全部新页 | 实际viewport尺寸及关键操作截图、无横向溢出 |
| U03 | 待真人验收 | #409运营退出软件修复已上线，真实退出未确认 | 登录→退出→旧会话API拒绝→重新登录→租户会话隔离观察；[issue409](https://github.com/vxture/vxture-karda/issues/409)保持开放 |
| U04 | 待外部确认 | 正式调用产品短票据已接，Agent实例/无workspace身份协议缺失模式拒绝 | 正式上游合同及真实签名调用、撤权与回执联调；不自造Agent/工作区 |
| U05 | 待外部确认 | 平台运营模型/OCR计量；T4/T5未新增运营模型调用 | 平台758及真实费用归属/账单核对；[issue102](https://github.com/vxture/vxture-karda/issues/102)真实OCR响应与计费确认 |
| U06 | 待外部确认 | 连接器内实现/自动PG通过，实际远端资料和增量运行未完整确认 | 正式来源授权、远端增量/撤回/失败恢复及用量证据 |
| U07 | 待外部确认 | 跨realm同一自然人缺正式关联时不允许猜测；相关审核暂停 | 平台可信关联协议/实际作者审核组合确认 |
| U08 | 待外部确认 | 出站方向、来源、digest、发布/撤回已写680，未完成真实消费方联调 | [issue103](https://github.com/vxture/vxture-karda/issues/103)正式消费者/字段与撤回验证 |
| U09 | 待核对历史issue | endpointCode/UPSTREAM_ACCOUNT_REFUSED仓内已有实现/守卫，未复核实际外部结论 | [issue168](https://github.com/vxture/vxture-karda/issues/168)、[issue206](https://github.com/vxture/vxture-karda/issues/206)逐项证据确认；本轮不冒关闭 |
| U10 | 已完成 | 总索引/04/05/06已更新；07收尾记录已建立 | 云端保存、刷新及首尾核验通过，222已登记 |
| U11 | 未开展/独立后续 | 正式行业语料与业务质量、实际规模性能、Ontos外部集成 | 独立规划审批；不计入本轮软件建设遗漏，也不宣称已完成 |

未确认不等于失败、也不等于通过。U01–U10不新增软件建设批次；真实验证发现缺陷时另记修复并按实际影响验证。用户已允许不确认项标记，当前不重复请求业务批准或假设默认认可。

## 4. 文档归档与后续入口

- [220总批次](220-product-operations-architecture-batches-20261129.md)：当前表为软件交付状态，R1/R2真实保留项见本登记。
- [221验收基线](221-unified-knowledge-acceptance-baseline-20261129.md)：A01–A26区分自动/线上/真实验收。
- [222飞书登记](222-feishu-architecture-document-register-20261129.md)、[229飞书待同步正文](229-feishu-closure-publication-pack-20261130.md)：旧云端内容保留，新增当前结论，禁止把过时状态当现况。
- 223–227为每批计划/逐项证据，400–440为实现映射，650–690为操作指南。旧过程文字仅历史；文首当前结论和228优先。

本收尾将最终本地文档通过docs-only PR归档。运行仓库必需文档/安全检查；工作流按既有设计跳过昂贵软件测试/构建，不修改CI规则，不再部署应用。
