# B1–B6：FW底座重构与发包实施

2026-12-31。用户已整体授权B的六批，并授权由实施方规划发包。租户面和产品运营面采用FW底座；平台通信以FW当前机制为准，通用缺口先修FW，再由KARDA消费正式精确版本。

## 2027-01-02 上线后门禁状态纠正（工程修复中）

用户报告 `/gate?from=%2Fknowledge%3Fas%3Dcustomer` 出现“权限暂不可用”，并说明订阅已到期。同一内置浏览器随后提供的 `/api/product/access` 与 `/auth/session` 均为 `anonymous`。这只能确认当前没有有效 KARDA 会话；不能证明此前的 unavailable 来自订阅过期，也尚未获得此前 503 的实际回执。新 FW 会话命名空间需要重新登录的上线说明仍适用。

已确认并修复的接入问题：平台 product-access 是包含订阅有效期的综合准入结果，不能当成独立席位事实。门禁专用读取改为先获取同一可信范围的 C2 商业事实；无有效订阅时保留到期/取消/暂停/付款状态，不初始化本地角色。有有效订阅时仍检查实时产品准入和显式产品角色。原 userAdmission 与业务接口围栏保留，门禁展示不授予访问；本地内容管理角色也不再改变订阅管理资格。

另统一独立 /gate 与实际客户知识页的检查范围：公共知识消费入口读取 /api/knowledge/access；私有产品入口继续读取 /api/product/access。公共知识不因私有维护订阅到期被新增收费门槛，私有维护、配置、数据权限仍由各自服务端入口执行。

| 已确认状态 | 展示/操作 |
| --- | --- |
| 匿名 | 登录 |
| 非活动账号、缺工作空间 | 分别说明账号或工作空间问题 |
| 有效订阅但产品准入拒绝 | 申请产品席位，不提示购买订阅 |
| 缺产品访问角色 | 联系产品管理员核对角色 |
| 订阅已到期 | 明确“订阅已到期”；管理者处理订阅，普通成员联系工作空间管理员 |
| 订阅取消、暂停、付款待处理 | 分别保留真实原因，普通成员没有账单操作 |
| 503、未知或无效回执 | “暂时无法完成访问检查”，不推断为过期或无权限 |

继续使用 FW 的 CustomerGatePage、createCustomerGateCheck 和 copy 内容槽位，未复制布局、登录或回跳实现。FW unavailable 的通用中英文文案同步准备上游修正；产品没有依赖未发布包，也未把用户先前的视觉批准移用到新页面。

本地 11 项门禁专项通过、0 失败/跳过；仅使用同版 @vxture/shared 的纯状态读取/投影，无本地服务或浏览器。完整类型、Linux 构建、真实 PG/Redis 回归及原必需 CI 尚待本次 PR；真实登录、真实到期订阅、截图与生产修复验收未完成。当前生产仍 v0.12.96，未发新包或部署、无 DDL/平台配置/席位/角色变更。本小批是六批上线后的纠错，不是新增 B7。S2/S3/W11/X01–X07保留。

## 2027-01-02 FW正式发包后采用

FW四包2.4.0已由上游控制流程53281422134正式发布并核验registry回执。已下载四包核验SHA512/SHA1，与先前候选逐发布文件比较：373文件中App的README和shell.css仅CRLF/LF不同，其余实现字节完全一致；不再以候选归档摘要替代正式registry摘要。KARDA精确manifest与lock切换为正式DS18.1.4/App2.4.0/Server2.4.0，进入原必需CI、正式合并/迁移/部署流程。此前本仓五类草稿保持不完整历史，不自行补造上游设计/人工验收结论。

## 2027-01-02 获取新版并推进正式上线准备

用户再次要求“获取新版本ds，fw，继续更新和推进上线”。实际查询DS18.1.4已正式发布，FW四包registry最新仍2.2.3，2.4.0候选尚未正式发布。正式采用不能以源码候选替代。

为当前配套FW1330c3c3a88035d2611c8c63b9ca0d987853d737 / DS18.1.4补齐完整产品验收：[PR463](https://github.com/vxture/vxture-karda/pull/463)精确宿主8a8b6376cb9af483cd8ac1c548f346cb87d06306，[53273568590](https://github.com/vxture/vxture-karda/actions/runs/53273568590)五项全通过。1281应用与7Java零失败/跳过，类型、完整Linux standalone、原静态/安全门禁、完整实际镜像及24组双语双域门禁全部通过，gitleaks53273572113通过。本次已覆盖真正最新配套组合，不再仅借前一组合结果。

测试/构建/审计候选锁0530245f7c4adadf95a3f469c80155c87d47890705e5936e6f158422556f7425一致；App字节与镜像和vxtpl也一致。四份artifact18455577672/18455419936/18455922367/18456311431已下载并校验ZIP及24PNG。完整索引temp/karda-current-pair-full-validation/engineering-index.json；最新版实际门禁temp/karda-current-pair-full-validation/gates/review.html。DS本地归档下载超时未当成功；远端检查实际安装并验证正式DS18.1.4。

现网只读核对v0.12.95/faf895f7，health/ready200且DB/Redis/Storage/Jena正常。正式manifest/lock未改，未合并、迁移或部署。发包侧仍缺真实设计/整套FW人工材料、同源封存和原生审批；已询问FW侧是否已有记录。正式采用、原必需CI、0065先于应用及回退顺序已落实为[上线执行单](../50-deployment/720-fw-foundation-rollout-20270102.md)。续作temp/karda-registry-rollout-stage.json。

## 2027-01-02 最新配套版本工程收口

FW1330c3c3a88035d2611c8c63b9ca0d987853d737 / DS18.1.4 的上游CI53270875745、隔离53270879024、源码准备53271884212均通过。精确sourceDigest为b1cd6012f33315a90c898c5d08657bc0202ddfe9f6954e3a1917a59b70235ff8；source-proof artifact18455701041/ZIP SHA256 cb51ba05541397b19d449fb885f34ce1304fd35574965b00f9cb6a280871245c，已下载与本地重新核验的源码摘要一致。

[PR458](https://github.com/vxture/vxture-karda/pull/458)最新宿主5fa95fe73959cd658907525c780fde1b9b17bb72，[53271407764](https://github.com/vxture/vxture-karda/actions/runs/53271407764)两个job及gitleaks53271413583全部通过：实际vxtpl14项注册/会话、5项PG、严格类型和完整Linux standalone；24组壳层、192组门禁、每面27组偏好、16项资源协议/6组资源浏览器、25项示例交互，以及1440/390客户路由上下文。最新App归档在vxtpl和浏览器消费者逐字节摘要一致。artifact18455275891与18455013489已下载校验，19个文件/12张PNG逐个核验。资源图片仍是工程夹具，不作为KARDA真实余额或人工视觉通过。最新索引temp/fw-current-pair-evidence/engineering-index.json，续作temp/fw-current-pair-evidence-stage.json。

本小批工程验证收口，B6正式交付仍未完成：设计对照、整套FW的真实人工界面证据、同源七类封存与四个归档、原生发包审批仍独立；最终registry配套版本采用后执行原必需CI和db-init0065先于应用切换。KARDA的1281+7完整回归绑定下述前一组合，不能当成新版正式registry的结果。本次无合并、正式发包、生产DDL或部署。

## 2027-01-02 B6完整回归结果与上游配套版本切换

[PR463](https://github.com/vxture/vxture-karda/pull/463)的精确宿主a0c130a160eb35f5f62763c2d6c92f1fa41c6404，[53270372345](https://github.com/vxture/vxture-karda/actions/runs/53270372345)四项检查全部通过：1281应用/PG/Redis/PDF/Office测试、7项Java，零失败/跳过；完整类型与Linux standalone（13静态页）；9项能力保全与9项原静态护栏；原OSV2.4.0扫描403npm、1Python、34Java，No issues found。gitleaks53270395861通过。测试、构建和审计均用完全相同的四包摘要及候选锁1b1b23906d83250b03d7ce32c44e1dd7a6bd933bff58dd73aa7f810d144ac7ab。artifact18454921192/18454847099/18454946522已下载核验，汇总temp/karda-b6-final-receipts/engineering-index.json。

上述完整产品回归绑定FWe8f3c070a0928d348cc9a582eaba06bf8d736295和DS18.1.3。验证期间，上游又合入FW1330c3c3a88035d2611c8c63b9ca0d987853d737（PR66）及配套DS18.1.4/源码9be75b27162a9e43082111944a40230f73470aba。改动包括紧凑产品字标与Node同步shell导出。e8源码准备53270781749在最终复核正确拒绝“main已前移”，未封包发布；不能将旧组合结果直接改写成新版验收。新版上游CI53270875745及隔离53270879024已通过。本仓PR458/53271407764的真实vxtpl四包消费已通过14项身份/会话、5项PG、严格类型及完整Linux standalone，配套DS仅在临时worktree升级18.1.4；响应式工程仍在收尾。正式manifest/lock未改。续作temp/fw-current-pair-evidence-stage.json。

保持B6收口，不新增批次。正式发包仍须当前设计及独立FW全界面人工材料、同源封存和原生审批；正式包可用后精确升级并运行原必需CI。此前门禁特定修订的用户通过继续保留。无合并、正式发包、生产迁移或部署。

## 2027-01-02 人工通过与B6最终回归

用户明确回复“通过，开始进行下一批次”。本次通过绑定PR462、精确宿主ed43decac8cc607f08c044f00a312dff1b4560cc、run53239176941和artifact18442295551，范围为实际KARDA门禁修订及资源条目来源说明。24张PNG及原始report摘要记录于temp/karda-gate-branding-review/owner-visual-acceptance.json；此前拒绝在这一具体修订上已被通过替代。独立Figma对照、全部FW界面和真实平台验收未据此改为通过。

继续B6最终工程验证。重新核对发现FW main已到e8f3c070a0928d348cc9a582eaba06bf8d736295（PR65，客户页头可选路由上下文）；四个正式包仍为2.2.3，2.4.0尚未发布。门禁及服务端实现未变。本轮将最新FW候选与修订后产品源码一起验证，正式manifest/lock保持已发布精确版本。六批总数不变，不新增B7。

## 2027-01-02 门禁信息块恢复与资源审阅纠正

用户指出内容卡片上方产品slogan和下方产品中英文价值描述丢失，并质疑资源图中大量条目的来源。追溯迁移前d9538b2的父版本发现：旧门禁确实包含这两个区域；FW2.4.0已有positioning、description、descriptionSecondary槽位，KARDA迁移时未完整传入，壳层的门禁回退也遗漏。无需复制FW或另造布局。

[PR462](https://github.com/vxture/vxture-karda/pull/462)在产品提供统一productGateBranding：客户AGENT KNOWLEDGE、员工PRODUCT OPERATIONS，上方slogan按原文恢复；下方中文“让知识相连　让智能有据”及英文“CONNECTED KNOWLEDGE. GROUNDED INTELLIGENCE.”同时保留在两种界面语言中。原产品文字进入现有双语catalog；客户/员工ProductGate和FrameworkShell匿名/异常回退共用。移除/gate原先传入的“验证通过后将自动进入产品”覆盖文案。身份、鉴权、额度、数据和FW包实现未改。

[53239176941](https://github.com/vxture/vxture-karda/actions/runs/53239176941)成功，精确宿主ed43decac8cc607f08c044f00a312dff1b4560cc；产品目录/门禁token/准入17项通过、0失败/跳过，i18n守卫、完整实际产品镜像构建和24组真实页面检查通过，PR462 gitleaks通过。页面为/gate、/knowledge?as=customer、/operations/gate × zh-CN/en-US × 1440/768/390/360。验证两个信息块位于卡片外、上下顺序正确、卡片在窗口内、无横向溢出、无测试控制器/页面异常/外部请求。浏览器安装CJK系统字体供DS现有回退栈使用，未覆盖DS字体令牌；不计为真实SSO或TLS验收。

artifact18442295551，ZIP SHA-256为2f4539d1b0b57ec969791bc926cf916fb03aa55e2c0a2e7f112461aa570b2e8c；分段下载后逐PNG核验摘要。实际KARDA修订入口temp/karda-gate-branding-review/review.html；旧review.html增加修订入口，原图保留作被拒绝版本对照。状态temp/karda-gate-branding-stage.json。产品修复同步回主重构工作分支；验证专用脚本/工作流仍只在独立分支。

原资源图来自FW scripts/pf06/fixture.mjs，并非KARDA租户资源清单。Loading meter、Unavailable meter、Unsupported meter、Member limit、90071992547409930点数及USD/CNY均为合成边界数据；产品没有引用这些固定条目。实际KARDA FrameworkShell通过/api/entitlement → productTenantQuotas映射当前租户ai.credit与storage.bytes，只显示AI点数和存储额度，读取失败保持未知。旧审阅页误将状态覆盖图当产品视觉材料，已明确来源并收进工程附录；新版产品审阅页只列实际数据来源，不伪造已登录面板。

本修订有17项专项/构建及24页面验证；之前1281项完整应用回归属于修订前候选，不改标签当新源码全量结果。正式包切换后仍执行原必需CI。此前视觉拒绝继续有效，新修订尚未取得人工通过；无FW发包、生产迁移/部署或平台修改。

## 2026-12-31 视觉拒绝与DS/FW重新获取

用户明确反馈“页面审查视觉效果不通过”，当前人工视觉验收改为rejected，不再使用旧pending口径；随后指示“重新获取ds，fw版本”。发包不能继续，原截图保留为被拒绝版本的对照。工程检查通过不抵消视觉拒绝。

已从GitHub重新获取精确源码压缩包：DS main8bf316894986206ab4bd14972a76664f7b378038，FW mainba1747ebebb98fdc70bf4ded88af354d0aac30cf。并在[52972381906](https://github.com/vxture/vxture-karda/actions/runs/52972381906)重新下载7个正式registry包，SHA-512 integrity和SHA-1 shasum逐一匹配；[PR461](https://github.com/vxture/vxture-karda/pull/461)及gitleaks通过。回执artifact18333046512，不含私包源码或tarball。

| 当前真实版本 | 结果 |
| --- | --- |
| DS design-system | 正式18.1.3 |
| DS design-ui / design-tokens | 正式15.1.0 / 6.1.0 |
| FW App/Server/AI/AI Server四包 | 正式latest均2.2.3 |
| FW main源码 | 四包2.4.0候选，尚未发布 |

本地下载DS system/UI大包遇网络超时，未当成功；远端干净runner已实际重新下载7包并核验字节。原FW工作区已装DS三包166个发布文件与新registry逐文件哈希完全一致。KARDA本地直接安装的DS18.1.3及App两包2.2.3共418个发布文件也完全一致；UI/Tokens是DS传递依赖，AI未安装仍为可选。FW壳层/门禁/示例视觉源码与新main压缩包一致，未发现旧源码残留。没有为版本刷新修改正式manifest/lock。

当前证据不支持将视觉问题归因为有更高版本未获取。后续以新获取的DS/FW为依据复核接入、字体回退、页面组织与审阅夹具；尚未确定具体根因，也未完成视觉修正。Figma连接仍不可用，不能将历史快照、自动测量或重新获取版本当视觉通过。

重新获取来源和包回执：temp/fw-ds-version-refresh.json、temp/fw-ds-refresh-stage.json及temp/ds-fw-refresh-1798723050200；已汇总工程索引。审阅页标记视觉拒绝，旧HTML另存review-original-rejected.html；原PNG未改。下一步是修正视觉并重新提交实际页面审阅，通过后才恢复受保护发包流程。

## 批次总览与当前所在阶段

实施批次共6个：B1–B6；另有前置B0能力盘点。当前在B6收口，不新增B7。B1–B5及B6源码清理已完成候选工程验证；“候选通过”与“正式交付”分别记录。

| 批次 | 主要内容 | 当前状态 |
| --- | --- | --- |
| B1 | 领域边界与应用装配解耦 | 候选通过 |
| B2 | DS/FW双域壳层、门禁、偏好与租户面板 | 候选通过；实际门禁修订人工通过，全部FW界面仍独立 |
| B3 | FW身份注册与平台通信统一 | 候选通过，真实平台验收保留 |
| B4 | 知识内核保全、PDF/Office及图像运行底座 | 完整回归和候选镜像通过 |
| B5 | 网页、HTTP工具和MCP共用知识消费边界 | 候选通过，真实Agent验收保留 |
| B6 | 旧实现退役、镜像运行、正式包切换及整体收口 | 镜像小批通过，正式包及最终验收待完成 |

## 2026-12-31 B6候选交付门禁与当前发包前提

[PR460](https://github.com/vxture/vxture-karda/pull/460)叠加于PR459，补齐原CI的完整静态检查范围及JS/Python/Java安全审计。[52969687739](https://github.com/vxture/vxture-karda/actions/runs/52969687739)两个job成功，PR460 gitleaks成功。精确宿主e4f243d6c9b4fa95d951403fdbf5b93c4222a0e6；artifact18331957345，ZIP SHA-256为de1467e9fbbf4e7b1bf0fcde443afad58da35d069e86aee5816c275b550b4b30。

能力保全基线9项通过、0失败/跳过；原9项静态护栏全部通过，覆盖文档编号、155表与Prisma/权限锁步、工作流、端口、双语、接口登记、Atlas契约、技术债和退役名称。用原CI的校验和固定OSV2.4.0扫描403个npm包、1个Python包和34个Java组件，结果No issues found。候选锁摘要836dfe6a2a6b6ca5e905c131a75668f8dcff724960a89fdce8b5595cb6618396，与已通过的镜像安装一致。原.osv-scanner.toml、正式依赖和必需CI均未改。

源码/打包消费者、完整应用回归、实际vxtpl、响应式界面工程、完整镜像及候选静态/安全检查现均有通过证据。此结果仍是候选门禁，正式registry切换后的原必需CI必须执行。应用、DDL、解析器源码与先前已验证候选完全相同。

本轮重新核对四包registry，最新已发布版本均为2.2.3；FW main仍ba1747ebebb98fdc70bf4ded88af354d0aac30cf，2.4.0未发布。控制仓package-release仍配置原生人工审批，本轮未提交发包请求、未读取已有secret值、未替人审批。Figma create_session及whoami仍因OAuth客户端配置缺失失败；原人工视觉结论继续待审阅。已向用户提供当前材料的设计/视觉审阅选项，不将“继续推进”解释为验收通过。

当前发包前提是取得真实设计对照及人工视觉结论，再封存七类同源证据并进入受保护发包流程。发包后继续KARDA正式依赖切换、原必需CI、0065迁移先于应用发布，以及独立真实验收。工程材料temp/fw-2.4-engineering-review/engineering-index.json已汇总本轮回执，续作状态temp/fw-delivery-gates-stage.json。

## 2026-12-31 B6候选镜像运行验收

[PR459](https://github.com/vxture/vxture-karda/pull/459)叠加于PR458，仅补充隔离镜像验收；[52963170763](https://github.com/vxture/vxture-karda/actions/runs/52963170763)成功，gitleaks成功。精确宿主9f93ff080aaba67e845a45d2cccfb6d69715194e，artifact18329091677，ZIP SHA-256为6cecd3ef065ff81cb42c94c190fc175649c0f22415d0c0810e73716d49cdac45。

沿用原生产Dockerfile，在独立worktree中安装与KARDA/vxtpl验收完全相同的FW2.4.0 App归档。正式manifest/lock、Dockerfile和部署工作流未改；镜像只在GitHub临时runner构建与运行，没有推送registry。应用、DDL及解析器源码与先前通过的候选一致。

9项容器运行检查通过：非root身份及无包凭证环境；完整standalone的真实DB/Redis/原件目录就绪；双域匿名/伪造会话拒绝及知识/运营壳层保护；容器内PDF、编号/故事DOCX、合并单元格XLSX、故事/备注PPTX解析及原件哈希一致；Alpine原生Sharp；内置Java/Jena实际验证；Redis故障时ready503而health200、恢复后ready200；同一原件卷在容器重建后保留；启动/重建前后155张表及约束指纹相同。

同时复用原0065真实PG测试，1项通过、0失败、0跳过：旧/新PDF解析快照保留，完整解析迁移重放及重复0065不改历史，未知版本和错误MIME组合继续拒绝。此项不代表任意旧应用镜像可以读取新7.2.0快照；选定旧镜像的回退兼容仍须单独判断。

镜像ID：sha256:eb0ed47d8d40c2f5912d3226b26ec0bb9bd8af3fec6945b36404cdf876138254。回执保存在temp/fw-runtime-validation/runtime.json，续作状态temp/fw-runtime-validation-stage.json，已并入工程审阅索引。入口采用回环HTTP配合可信HTTPS转发的测试夹具，不计为端到端TLS、真实SSO、真实平台或人工视觉验收。

本小批推进了B4的镜像底座及B6运行收口，没有发布FW、执行生产迁移或上线应用。下一步仍按当前Figma对照/人工视觉、受保护FW发包、正式依赖切换与原必需CI、db-init0065先于应用部署、真实验收的顺序推进。

## 2026-12-31 FW发包补充工程验收

独立草稿[PR458](https://github.com/vxture/vxture-karda/pull/458)叠加于PR457，只增加远端隔离验证工具；不改正式依赖、不发包、不部署。验证宿主提交75bd27040535ebb355a4c3e51b565699b0c5f638；FW仍为ba1747ebebb98fdc70bf4ded88af354d0aac30cf，sourceDigest为a2e4f92230f4337d174de0f05b9efc4be53a941a33f0717d8fb12e30a5bd4e9d，与prepare-stable源码证明一致。

[52960054389](https://github.com/vxture/vxture-karda/actions/runs/52960054389)两个job均成功，PR458 gitleaks成功：

| 项目 | 当前结果 |
| --- | --- |
| 实际vxtpl来源 | vxture/vx-agent-vxtpl@2eac7c321b98266171d1f7a23ffab810e8e3fc3d，只读精确来源，在临时worktree安装四包2.4.0 |
| App实际适配 | 14项通过：双域注册、单进程宿主、登录/回调/会话、权限撤回、中央撤回、跨域拒绝和启动恢复 |
| AI实际存储 | 5项通过：真实产品DDL幂等及最小权限、并发CAS、重复意图、执行前撤权、跨连接恢复与范围隔离、未知结果不重放 |
| vxtpl类型与构建 | strict、skipLibCheck:false、无FW源码别名；完整Linux standalone成功 |
| 包的一致性 | KARDA完整Linux候选与vxtpl使用的App两包SHA-256逐一相同；四包版本和归档摘要已记录 |
| 壳层与门禁 | 24组Shell组合、27组偏好；192组Gate身份/状态/宽度/语言组合、恢复焦点和草稿保留通过 |
| 资源及示例 | 16项资源协议、6组资源浏览器场景、27组偏好、25项示例交互通过；0/未知/不限量及币种语义保留 |
| 边界与图片 | 打包消费者、浏览器/服务端导入边界、6项产品隔离检查通过；12份PNG及安全JSON的哈希已下载核对 |
| 当前artifact | vxtpl18327727346、界面18328575624；不含私有FW tarball |

初次验证发现的是验证夹具问题：pnpm exec不保证npm_execpath；vxtpl原checker漏拷贝当前Cookie命名依赖，且内存Redis只识别旧版固定TTL的Lua文本。已显式独立安装、补入同一产品SHA的原文件并记录哈希、使用独立真实Redis。产品源码、原checker文件及业务断言均未改。AI原checker只接受RC，保持原样；稳定候选宿主调用同一真实产品存储和原PG测试函数。不能将这些修正描述为未改造原checker整体直接通过，也不能把候选归档安装写成正式registry采用或真实SSO。

本地审阅入口：temp/fw-review-visual/review.html；工程索引与文件摘要：temp/fw-2.4-engineering-review/engineering-index.json、file-hashes.json。待审阅的具体界面来自先行成功job163966402535/run52958801153/artifact18327846015；最终同源重跑材料另存visual-final，不替换用户正在审阅的材料。

用户明确选择“待审阅，先继续工程验证”，人工视觉验收仍为pending。Figma连接create_session与whoami均因OAuth客户端配置缺失失败；当前设计对照未完成，不将仓内历史Figma快照当本次通过证据。现有材料是工程审阅交接，尚非七类齐全的封存发包申请。

下一步顺序：完成当前设计对照和人工视觉确认；以相同sourceSha/sourceDigest及四包摘要封装受保护发包材料；按原package-release人工审批发布；KARDA再精确更新正式manifest/lock、运行原必需CI，并按db-init0065先于应用切换的顺序推进。未进行生产DDL、平台配置、正式发包或生产部署。

## 当前结论与路由决策

采用FW注册模式。KARDA只声明共享业务路由 `/knowledge?as=customer|workforce`，不再维护另一套登录、会话、回跳和平台协议。客户与员工使用独立注册、Cookie、会话空间和固定认证/API路径；共享的是知识实现。缺失、重复或未知选择器不能穿过FW的认证回跳白名单。

[FW PR63](https://github.com/VXTURESTUDIO/vxture-framework/pull/63)已合并共享路由策略和history投影导出；[PR64](https://github.com/VXTURESTUDIO/vxture-framework/pull/64)已合并宿主统一偏好、运营执行/库存目录和资源audience。两批汇入同一2.4.0候选，不单独发布2.3.0。

## 2026-12-31 Linux候选集成结果（覆盖此前本地限制）

独立候选草稿：[PR457](https://github.com/vxture/vxture-karda/pull/457)，叠加于基线PR456。正式manifest/lock保持App2.2.3与DS18.1.3。验证只在临时Linux worktree安装由精确FW main打包的2.4.0 App两包，不发布tarball、不修改原有必需CI或生产环境。

| 验证项 | 结果与来源 |
| --- | --- |
| 产品候选提交 | 3a41a352b0f59b32cc7e877ab64be0b93f873d19 |
| 精确FW来源 | ba1747ebebb98fdc70bf4ded88af354d0aac30cf |
| Linux完整验证 | [52953997723](https://github.com/vxture/vxture-karda/actions/runs/52953997723)，两项成功 |
| 应用/PG/Redis/PDF/OOXML | 1281项通过，0失败、0跳过；包含统一知识消费和私有知识隔离 |
| Java语义运行时 | 7项通过，0失败/错误/跳过 |
| 类型与standalone | 完整Linux构建成功，13个静态页面生成；不再由Windows链接限制阻断候选验证 |
| 机密扫描 | PR457 gitleaks通过 |
| 候选JS依赖审计 | 隔离安装锁的pnpm audit为0公告；不能替代正式升级后的必需OSV门禁 |
| 构建回执artifact | 18325811335 |
| 回归回执artifact | 18325602332 |

首次全量Linux回归曾执行1280项，1277通过、3失败、0跳过；失败揭示PDF解析器已升级而数据库CHECK未扩展。已补0065与baseline，并给0031加前向重放保护。新增真实PG回归验证：旧版本记录保留，新版本可写，完整解析迁移重放和重复0065均不改历史，未知版本与错误mime组合继续拒绝。表数仍155，无列、权限或历史行改写。0065只在隔离测试执行，生产须通过正常db-init先于应用切换。

另将FW壳层运营导航/提示归入现有双语catalog；10项catalog回归及i18n守卫通过。相关修复已回收到主重构分支，候选验证专用工作流未并入该分支。

B1–B5的当前源码和B6候选清理已通过上述完整候选验证。六批的正式交付仍等待：FW当前SHA的七类证据/人工确认、受保护发包、KARDA精确升级已发布2.4.0并运行原必需CI，以及真实两域/390px/失效传播验收。不能把候选打包安装写成正式registry消费验收。

## 逐批状态

| 批次 | 已实施 | 仍需完成 |
| --- | --- | --- |
| B1 | 纯semanticValueHash、客户Actor、HTTP分发和七类后台服务装配；已有提交a134b30 | 候选完整CI已通过；正式包切换后原必需CI |
| B2 | 已发布App2.2.3/DS18.1.3精确基础及显示偏好a35c605；双面FW Shell、Gate、账户/租户面板、20项导航、AuxiliaryHost候选d9538b2 | 正式App2.4.0安装、原必需CI和实际界面验收 |
| B3 | 候选49f3c98：FW独立两域装配、认证路由、当前会话、后台不刷新上下文、商业/Provisioning/Atlas/Runos/执行/库存出口；本地产品策略单独投影 | 正式包后的原必需CI与真实平台验收 |
| B4 | 候选3ff49df：保留现有知识任务/图谱/发布/配置内核；Sharp取代Pillow，pypdf7.2.0及旧解析版本兼容；Node专属instrumentation分支 | 候选PDF/OOXML、领域PG及完整镜像运行已通过；正式发布与真实验收保留 |
| B5 | 候选6b2c955：网页、HTTP工具和MCP共用executeConsumerAction；原件、目录、调用、反馈与trace统一应用入口；现有PG场景接入此边界 | 候选供给PG已通过；真实Agent验收 |
| B6 | 旧壳层/门禁皮肤、旧OIDC/会话存储/退出/票据及人员传输实现退役；保留旧URL、inert调度入口和历史记录 | 候选镜像运行已通过；正式依赖切换、原必需CI和视觉/真实平台验收后收口 |

六批尚未整体交付，也未部署。B2–B6候选代码有依赖关系，逐批提交只供审阅，不逐提交上线。

## 复用与保全边界

- FW负责壳层、门禁、显示偏好、租户切换、认证与协议。产品只提供可信配置、当前权限和业务投影，不复制FW源码。
- 专有人员/库范围角色、Owner显式确认、审计筛选/证据及三层配置继续由KARDA现有业务内核裁决。FW通用CMS/角色/配置持久层不能直接替换现有155表。运营概览、配置、审计等具体业务页尚保留原工作流，不能宣称所有FW管理模板已接入；诊断页仍是占位。
- 公共知识消费只要求有效Accounts身份和组织/工作空间，不额外要求私有维护订阅。私有维护仍使用现有准入及后台权限校验；实时失效通知分别复核。
- 保留知识ID、原件键/哈希、精确证据与定位、修订/发布/撤回、当前权限、PR431/c95ec726 Owner政策、配置继承、任务租约/围栏、原请求、回执和计量事实。新增0065约束扩展迁移源；未执行生产DDL，也无生产数据或平台配置变更。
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

当前SHA的vxtpl候选工程消费验收已通过。正式发包仍缺Figma对照、人工界面确认、七类完整验收证据封装，以及受保护package-release环境的人工批准。成功的源码/隔离验证不能代替这些证据；不复用旧SHA验收、不伪造人工确认、不替人批准。只允许realPlatformAcceptance按原流程延后。

发包完成后，KARDA manifest与lock同时精确升级2.4.0，再运行常规类型、Linux standalone构建及完整PG/Redis/应用/Java/安全CI。当前正式依赖仍是2.2.3；候选验证只在隔离安装目录使用打包产物，未以源码替代正式依赖。

## 本地验证与限制

- 候选安装包类型检查通过；能力保全检查通过；文档、工作流与数据架构守卫通过，155表保持锁步。
- 已验证实际FW默认通信、晚到身份变化/不重放、库存重试提示、两域身份投影、Owner政策、执行/库存领域解析、公共知识入口、回跳隔离、DS Gate token、显示偏好及Sharp图像预算。最终集中专项57项全部通过，零失败/跳过；另有历史PDF解析版本1项通过。这些是专项，不是完整应用验收。
- 旧候选快照Next构建完成编译、类型与13个静态页面生成；standalone文件复制因Windows symlink EPERM失败，完整构建未通过。后续源码清理及公共入口修正晚于该快照，不能借此宣布最终源码构建通过。
- Python脚本语法及Linux完整PDF/OOXML运行已通过。本地运行仍受限制：系统Python别名不存在，独立环境执行受Application Control限制。已通过独立Linux CI补齐验证，不绕过本机控制。历史解析版本兼容专项已通过。
- npm依赖在前一基础批audit为0公告；最终依赖锁与Python包仍需阶段CI的安全门禁，不借旧结果替代。


## 2027-01-02 登录后门禁缺卡与连续闪烁（修复候选）

v0.12.97/f6038bfb 已部署，16项HTTP/SSR检查通过；用户随后反馈登录后多次只见上方标语和下方价值描述，看不到中心卡片，无法辨别门禁。此前检查没有覆盖已登录浏览器的连续过渡，不能作为本问题通过证据。当前内置浏览器工具初始化报 kernel assets 路径缺失，尚未直接查看该真实会话。

源码证据：FW GatePage 在 checking 状态明确只渲染 sr-only 文案，隐藏 GateCard；KARDA PortalShell 将事件的 scope+revision 同时作为会话重建键，首次 ready 和普通业务版本更新会再触发 session loading；FW 自动检查通过时无条件 replace 目标地址，内嵌目标页门禁存在自动同页循环风险。这三项分别为确定的显示/生命周期缺陷和可复现的循环风险，不能冒充已经捕获真实会话的全部网络时序。

FW PR69 准备2.4.1候选：始终显示等待卡片、支持宿主等待原因、自动同页跳转停止并说明页面尚未就绪；手动重查仍可再打开。KARDA将业务内容刷新键与身份会话键分开；普通事件继续复核准入和刷新数据，身份范围变化/撤权仍立即清理旧工作空间。等待文案区分知识入口、产品准入和客户/员工会话恢复。

本地8项状态/事件专项通过，零失败跳过；完整类型、同源候选浏览器连续走查、FW工程检查尚待本次PR。正式依赖保持DS18.1.4/FW2.4.0，未使用源码别名或未发布版本上线。正式2.4.1发包、产品采用和原生产审核仍按既有规则；新设计/视觉和真实客户验收不沿用旧批准。根目录用户00-index/253修改不进入本PR。


## 2027-01-02 门禁过渡修复：正式FW2.4.1采用中

FW PR69已合并6deb36d1f5b39c663ea94e2b341e584ef2e31ca6；主干CI53313183141、隔离53315298167、prepare53315786126、真实vxtpl消费53315700007及受控KARDA连续走查53312832946均通过。用户明确批准本次视觉验收，并单独批准“明确批准本次设计验收例外，继续发布”：当前视觉方案作为2.4.1设计依据，独立Figma对照未执行、不宣称通过；例外仅限本次，不改变后续版本和原生发包/部署审核。

受保护发包53328532517已由用户在GitHub批准并成功。四个正式registry2.4.1均为latest；重新下载全部tarball，SHA256/SHA1/SHA512逐一等于封存及实际消费者使用的字节。App两包也与16组连续浏览器走查的包完全一致。KARDA正式manifest/lock现精确采用App/Server2.4.1，DS保留18.1.4；无file/link源码替代，原24小时规则仅新增两项精确已批准版本例外。

下一步原产品PR/main必需CI、应用构建和production原生人工审核，再验证线上等待卡片与跳转。当前尚未部署产品，生产仍v0.12.97，无DDL/平台配置/席位/角色变更。受控检查不替代真实客户登录和原始闪烁网络时序验收；S2/S3/W11/X01–X07保留。正式证据在temp/karda-gate-transition-incident/release/stage.json、registry-archives-verified.json、evidence/acceptance/design-exception.json。
