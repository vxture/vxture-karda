# B1–B6：FW底座重构与发包实施

2026-12-31。用户已整体授权B的六批，并授权由实施方规划发包。租户面和产品运营面采用FW底座；平台通信以FW当前机制为准，通用缺口先修FW，再由KARDA消费正式精确版本。

## 当前结论与路由决策

采用FW注册模式。KARDA只声明共享业务路由 `/knowledge?as=customer|workforce`，不再维护另一套登录、会话、回跳和平台协议。客户与员工使用独立注册、Cookie、会话空间和固定认证/API路径；共享的是知识实现。缺失、重复或未知选择器不能穿过FW的认证回跳白名单。

[FW PR63](https://github.com/VXTURESTUDIO/vxture-framework/pull/63)已合并共享路由策略和history投影导出；[PR64](https://github.com/VXTURESTUDIO/vxture-framework/pull/64)已合并宿主统一偏好、运营执行/库存目录和资源audience。两批汇入同一2.4.0候选，不单独发布2.3.0。

## 逐批状态

| 批次 | 已实施 | 仍需完成 |
| --- | --- | --- |
| B1 | 纯semanticValueHash、客户Actor、HTTP分发和七类后台服务装配；已有提交a134b30 | 最终集成CI |
| B2 | 已发布App2.2.3/DS18.1.3精确基础及显示偏好a35c605；双面FW Shell、Gate、账户/租户面板、20项导航、AuxiliaryHost候选d9538b2 | 正式App2.4.0安装、完整构建和实际界面验收 |
| B3 | 候选49f3c98：FW独立两域装配、认证路由、当前会话、后台不刷新上下文、商业/Provisioning/Atlas/Runos/执行/库存出口；本地产品策略单独投影 | 正式包与完整Linux/PG/Redis集成CI；真实平台验收 |
| B4 | 候选3ff49df：保留现有知识任务/图谱/发布/配置内核；Sharp取代Pillow，pypdf7.2.0及旧解析版本兼容；Node专属instrumentation分支 | Linux PDF/OOXML及镜像原生依赖验证；领域PG回归 |
| B5 | 候选6b2c955：网页、HTTP工具和MCP共用executeConsumerAction；原件、目录、调用、反馈与trace统一应用入口；现有PG场景接入此边界 | 完整供给PG回归和真实Agent验收 |
| B6 | 旧壳层/门禁皮肤、旧OIDC/会话存储/退出/票据及人员传输实现退役；保留旧URL、inert调度入口和历史记录 | 正式依赖切换、完整CI、运行与视觉验收后收口 |

六批尚未整体交付，也未部署。B2–B6候选代码有依赖关系，逐批提交只供审阅，不逐提交上线。

## 复用与保全边界

- FW负责壳层、门禁、显示偏好、租户切换、认证与协议。产品只提供可信配置、当前权限和业务投影，不复制FW源码。
- 专有人员/库范围角色、Owner显式确认、审计筛选/证据及三层配置继续由KARDA现有业务内核裁决。FW通用CMS/角色/配置持久层不能直接替换现有155表。运营概览、配置、审计等具体业务页尚保留原工作流，不能宣称所有FW管理模板已接入；诊断页仍是占位。
- 公共知识消费只要求有效Accounts身份和组织/工作空间，不额外要求私有维护订阅。私有维护仍使用现有准入及后台权限校验；实时失效通知分别复核。
- 保留知识ID、原件键/哈希、精确证据与定位、修订/发布/撤回、当前权限、PR431/c95ec726 Owner政策、配置继承、任务租约/围栏、原请求、回执和计量事实。没有DDL、生产数据或平台配置变更。
- 新FW会话空间与旧RP存储独立，旧Cookie不能取得新会话权限；正式切换需纳入重新登录及失效传播验收，不迁移明文凭证。
- S2/S3/W11和X01–X07仍独立开放；本次重构不替代产品功能、真实资料、计费或业务验收。

## 上游2.4.0来源与发包门禁

| 项目 | 精确证据 |
| --- | --- |
| main | ba1747ebebb98fdc70bf4ded88af354d0aac30cf |
| PR64 head | 907999670914867c364da3ded61dcb9123916eef |
| PR CI | [52945476233](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/52945476233)，成功 |
| main CI | [52947108738](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/52947108738)，成功 |
| 隔离验收 | [52947328400](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/52947328400)，成功 |
| prepare-stable | [52948358128](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/52948358128)，成功 |
| source proof artifact | 18323037730 |
| source proof ZIP SHA256 | 6389a9d66bec43a255989441f4fa60157d16d700536c6ab57dea378f785d2e90 |

当前四包2.4.0均为候选，未发布。上游stable流程要求四包同版，KARDA只消费App两包，AI两包保持可选。

正式发包尚缺当前SHA绑定的七类验收证据封装（包括vxtpl消费及人工界面确认）和受保护package-release环境的人工批准。成功的源码/隔离验证不能代替这些证据；不复用旧SHA验收、不伪造人工确认、不替人批准。只允许realPlatformAcceptance按原流程延后。

发包完成后，KARDA manifest与lock同时精确升级2.4.0，再运行常规类型、Linux standalone构建及完整PG/Redis/应用/Java/安全CI。当前正式依赖仍是2.2.3；候选验证只在隔离安装目录使用打包产物，未以源码替代正式依赖。

## 本地验证与限制

- 候选安装包类型检查通过；能力保全检查通过；文档、工作流与数据架构守卫通过，155表保持锁步。
- 已验证实际FW默认通信、晚到身份变化/不重放、库存重试提示、两域身份投影、Owner政策、执行/库存领域解析、公共知识入口、回跳隔离、DS Gate token、显示偏好及Sharp图像预算。最终集中专项57项全部通过，零失败/跳过；另有历史PDF解析版本1项通过。这些是专项，不是完整应用验收。
- 旧候选快照Next构建完成编译、类型与13个静态页面生成；standalone文件复制因Windows symlink EPERM失败，完整构建未通过。后续源码清理及公共入口修正晚于该快照，不能借此宣布最终源码构建通过。
- Python脚本语法通过。完整PDF/OOXML本地运行未通过：系统Python别名不存在，独立环境执行受Application Control限制。保留Linux CI验证，不绕过本机控制。历史解析版本兼容专项已通过。
- npm依赖在前一基础批audit为0公告；最终依赖锁与Python包仍需阶段CI的安全门禁，不借旧结果替代。
