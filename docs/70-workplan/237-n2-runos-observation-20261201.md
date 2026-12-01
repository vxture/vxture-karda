# N2 Runos观察计量与最小Skill验收

平台#758已发布v0.33.25，Runos v0.29.3。产品问题#432；修复PR433。

- [x] 核对平台Issue上线证据及正式员工context：runos.call=observe且ready=true；沙箱hard且QUOTA_REQUIRED。
- [x] 区分quota_policy与计量读数，严格检查资源准入、提供方及执行票范围；旧协议默认hard。
- [x] 无读数显示“暂无计量记录”，观察计量显示“不要求次数额度”。
- [x] 5项定向执行客户端测试通过；最终CI待完成。
- [x] 合并、部署并核对线上状态。
- [x] 获取github.playwright-automation-fill-in-form@1.0.0约650B内容包，只分发、不执行步骤或沙箱。
- [x] 核对Runos事实/outbox、平台settled、产品×stable成本主体与相同调用重放不重复计量。
- [x] 更新Issues及本地交付记录；#432关闭，#758保留整体联调；未知费用保留pending。飞书本轮增量待同步。

N2仍未整体完成：OCR/向量化、最小库审核发布、退出/租户体验与完整异常验收继续保留。N3公共客户端协议与N4内容建设独立跟踪。

## 真实协议联调证据

2026-12-01正式员工会话完成服务端协议联调：task 36285693-c96a-4265-a880-95a57baafaa1，call ded88271-40a8-4f08-84ec-8522b60601d6，execution b035657a-ba40-43d8-8b0c-d74deb86515d。runos_resolve确认唯一只读同步fetch操作，runos_invoke返回650字节文本、零资源、distributed。未执行Skill内容，未启动sandbox。该诊断使用正式Accounts换票和真实员工上下文；当时PR433尚未部署，不能当成页面生产连接器支持Skill。

平台reservation e155d504-465f-443a-ac46-1e219b03e682，source_event 1bfe9ab5-278b-4a18-bcf1-53d02ab980ad，runos.call=1，quota settled，cost pending。提供方outbox只读查询确认fact=succeeded、delivered=true。重放同一settle事实返回200/revision3，随后usage仍只有一条且amount1；原回执replayed=false如实保留，未据此宣称flag=true。费用confirmed/estimated/currency均null。

证据：temp/n2-runos-skill-live-20261201.json、n2-runos-usage-live-20261201.log、n2-runos-outbox-live-20261201.log、n2-runos-replay-live-20261201.log。

## 上线结果

v0.12.81 / 783db4e1，deploy46564278079成功，health200。新版executionClient.ticket及只读resolve通过；使用新call b667b193-7c2b-4110-9875-1d4f04fb7098（只解析，无invoke），成本主体匹配。复用已结算call再次换票403 access_denied，换新标识成功，保持平台防线。线上工具调用行观察计量、无需次数额度、已用1、可查询/资源已就绪，明细显示runos.call1 settled/costpending。#432完成关闭。
