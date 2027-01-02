# FW底座正式采用与上线执行单

2027-01-02。范围为已批准B1–B6重构的正式包采用和上线，用户本次再次明确要求获取新DS/FW并推进上线。当前仍在B6收口。

## 当前版本与验证结论

| 项目 | 已核实状态 |
| --- | --- |
| 正式DS | 18.1.4，包版本ID1888382488，源码9be75b27162a9e43082111944a40230f73470aba |
| FW正式四包 | 均2.2.3；2.4.0尚未发布，不能写作已采用 |
| 配套FW候选 | 2.4.0，源码1330c3c3a88035d2611c8c63b9ca0d987853d737，配套DS18.1.4 |
| 产品正式manifest/lock | 仍为App2.2.3/DS18.1.3，未因候选检查修改 |
| 当前生产 | v0.12.95/faf895f7；2027-01-02实测health/ready均200，DB/Redis/Storage/Jena正常 |

[PR463](https://github.com/vxture/vxture-karda/pull/463)的精确宿主8a8b6376cb9af483cd8ac1c548f346cb87d06306，[53273568590](https://github.com/vxture/vxture-karda/actions/runs/53273568590)五项全通过：1281应用/PG/Redis/PDF/Office与7Java，0失败/跳过；完整类型与Linux standalone（13静态页）；9项能力保全与9原静态护栏；原OSV2.4.0扫描403npm+1Python+34Java，No issues found；实际生产Dockerfile构建及24组真实产品门禁。gitleaks53273572113通过。

测试、构建、审计和镜像的App归档摘要一致，并与实际vxtpl消费者一致。候选锁0530245f7c4adadf95a3f469c80155c87d47890705e5936e6f158422556f7425；完整回执temp/karda-current-pair-full-validation/engineering-index.json。实际界面入口temp/karda-current-pair-full-validation/gates/review.html。这里是候选安装，不替代正式registry消费及原必需CI。

## 正式采用与上线顺序

1. FW按其现有流程补齐本版真实设计对照、整套界面人工验收，封存同一源码摘要的七类材料及四个包。原生package-release由人类操作；不以聊天中的产品门禁通过替代整套FW材料。当前源码证明为prepare53271884212/artifact18455701041。
2. 从私有registry读取四包2.4.0的元数据及归档，核验name/version、SHA512、同批App/Server关系和配套DS18.1.4。KARDA仅直接消费App两包，AI两包继续可选。与候选归档比较差异，差异必须解释和验证。
3. 用干净交付分支汇总已验证产品源码；排除临时候选工作流、包替换脚本、temp和用户未提交的00-index/253。正式manifest与pnpm lock同时精确升级App2.4.0/DS18.1.4，不保留file路径或源码别名。
4. PR面向main，保留quality-gate、build、test-coverage、audit、gitleaks五个原必需门禁；合并精确SHA后完成原main CI。正式包产生的锁与候选锁可因来源不同而不同，不能直接复用候选CI。
5. 确认部署配置仍使用现有独立客户/员工client、原回调、issuer、产品ID、DB、Redis和对象卷；不增加平台注册或权限。新FW会话空间要求重新登录，旧Cookie不能获得新会话权限。持久后台任务保留，不盲目重放未知结果或用旧会话恢复授权。
6. 按同一已通过main SHA触发原db-init apply（expected_sha固定，confirm=yes），经原production环境审阅。0065只扩展PDF解析版本约束，必须先于新应用；验证155张表和历史记录保留。其他生产DDL不随意增加。
7. 再为同一SHA分配下一个未占用正式版本（当前预计v0.12.96，发标签前重新核对），由原tag工作流构建发布，经原production环境人类审阅。Agent不代替人类批准。
8. 上线后核对health/ready中的正式版本与SHA、DB/Redis/Storage/Jena，以及双域匿名/伪造会话拒绝。真实客户/员工登录、390px、权限失效传播、知识读取/生产/发布历史、Agent及实际计量单独验收；不从匿名夹具推断已通过。

## 回退边界

保留当前v0.12.95镜像和对象卷。0065为兼容扩展，回退不删除新增解析版本、不收紧约束、不改写历史行；新版已产生pypdf7.2.0快照后，不能假定任意旧应用能读取，须先验证旧读取器，必要时修复后继续发布。不要把回退当作重新授权、恢复旧会话或重放未知任务。

## 当前未满足的前提

FW2.4.0尚未进入registry，当前设计对照和整套FW人工视觉记录未取得，七类同源封存及原生发包审批尚未完成。已向用户询问FW侧是否已有真实验收记录，产品工程准备继续完成。当前未合并、迁移、发标签或部署；不能因上线授权而伪造缺失材料或跳过既有保护。

## 2027-01-02 最终窄屏修订与可执行交付版本

上游最终候选已前移至FW8a8da7321df2f161304a6ea4336e4be43bfb7ad0，仍配DS18.1.4。变化仅限可选客户页头CSS、README和对应浏览器检查；门禁、服务端、知识内核未变。最新main CI53275132550、隔离53275135506、prepare53279647672通过；本仓PR458/53280555106消费者和界面工程通过，14身份/会话、5PG、类型/standalone、24壳层、192门禁、资源与示例检查均通过，包含767/768边界及320像素单行。源码摘要59f7013d22f9681a7d8f2e6e1311720e3ced9d9c60801d3fc16d36203b5f214d，source-proof artifact18458092263。

已留存与该消费者完全相同的四包归档（本地temp/fw-final-release-preparation/accepted-packages），SHA256及SHA512/SHA1逐一核验。通过加密传输回收，公共artifact未上传明文私包；私钥不进入源码或发包草稿。FW未发布Release草稿保存五类真实材料和同批包，release507470167/asset988912299，归档SHA256 cd6e043a4126f211f6765e3445abaae6ac996491e7c18310e1bde951bd87fa18。草稿明确标记设计对照、产品所用壳层/资源面板的人工视觉记录尚缺，禁止当完整发包申请。

干净交付分支codex/karda-fw-production已准备DS18.1.4/App及Server2.4.0精确manifest与registry形式锁文件；未放临时候选脚本、file路径或用户00-index/253。pnpm实际解析锁并确认版本；本机离线frozen验证因字体包元数据缓存缺失停止，未绕过供应链策略。正式registry安装仍待FW2.4.0发包，不能把锁文件准备写作已安装。交付分支此时仅本地准备，未合并/迁移/发标签/部署。

## 2027-01-02 正式registry已可用

上游publish-stable53281422134完成四包2.4.0正式发布和回执核验，当前发包前置已由上游流程完成。KARDA已获取实际registry四包并核验SHA512/SHA1，App README/shell.css仅换行差异，其余373发布文件内容一致。正式锁已改用registry实际摘要/下载地址，不用本地候选摘要冒充正式安装。后续执行原必需PR/mainCI、0065固定SHA迁移、正式tag与production审阅及线上验收；本次不再向用户重复索取已发布包的上游记录。

正式PR首次CI53284419116的静态/安全通过，build/test在frozen安装的pnpm11默认24小时冷静期被拦（仅刚发布的DS18.1.4/App及Server2.4.0三项）。已将用户明确批准、经上游原生发布及实际registry完整性核验的这三个精确版本加入现有minimumReleaseAgeExclude；不加scope通配、不关闭默认冷静期或修改第三方策略。随后重新执行原必需CI。
