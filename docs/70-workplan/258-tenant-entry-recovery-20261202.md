# 租户知识入口失效恢复修正

2026-12-02，用户实际Chrome截图显示/knowledge?as=customer进入“当前工作身份不可用”，裸main实测48px宽、1920px视口，中文竖排。此为本产品准入与异常呈现故障，不能归咎用户硬件或要求重新规划。

根因：知识入口绕过租户middleware门禁，availableKnowledgeContexts吞掉身份读取失败；无上下文分支既未复用ProductGate，也未区分会话过期、身份服务不可用、账户停用及缺组织/工作区。用户实际浏览器经正常Accounts SSO恢复完整门户，说明正常认证可恢复，未修改账户、权限或平台侧。

修正：知识客户门禁复用原ProductGate，仅选择与publicCustomer一致的身份读取端点；匿名显示登录、服务失败503重试、停用与缺工作区分别解释，不要求私有维护订阅，不放宽API授权。返回原realm/path/query深链接。员工缺上下文进入既有operations门禁而不借客户身份。门禁width100%/min-width0/min-height100svh，身份选择页显式宽度。

状态：PR454实施，等待集中检查与正式部署验收；未完成不冒充通过。没有新DDL、DS升级、知识修改、模型调用或平台侧改动。

验收：无Cookie及失效Cookie实际HTTP到门禁；状态机区分各身份状态；正式浏览器正常SSO回完整原目录；不能出现48px异常页。已有有效租户主路径和员工身份隔离保留。

总批次：架构/T1–T5/N1历史交付；N2按例外收口；N3历史软件/适配与外部保留；N4首期服务/原费用保留；C上线/窄屏保留；S1原导航已恢复，本次准入故障收尾中；S2/S3未批准，W11员工评测另列。

## 已确认恢复与阶段检查

用户实际Chrome标签1677487084截图同URL故障，原main宽度48px、视口1920px。正常/auth/login?returnTo=/knowledge?as=customer经Accounts SSO自动回原页，完整4组20项门户及公共3库/3服务恢复，无人工凭证、权限或账户变更。

PR454最终5535d785，分支CI46831062620/scan46831062608与主干CI46831548116/scan46831548082全部成功；1298应用+7Java零失败零跳过。合并faf895f74966cd2a7c726e8f3131ee04333dd3df，v0.12.95部署46832701637进行中。首轮新增断言字符串转义错误已纠正，不计为通过。

## 正式上线与验收结论

v0.12.95部署46832701637成功。公网ready200确认v95/faf895f7及db/redis/storageConfig/Jena均ok；匿名/api/knowledge/access和失效伪Cookie均200 anonymous。匿名/knowledge?as=customer实际HTML包含共享karda-entry与/api/knowledge/access，不再含“当前工作身份不可用”。没有绕过正式API授权。

用户实际Chrome在部署前已通过正式Accounts SSO恢复完整门户，本轮未主动注销用户。部署后浏览器控制service_info连续超时，无法补读新门禁像素宽度；真实浏览器最终宽度与新门禁登录按钮点击验收保留，不将HTTP结果当视觉通过。共享门禁已显式width100%/min-width0，旧48px裸main路径已退出。

软件修复已上线；视觉复核待工具恢复。飞书本次新增事故记录未写入，原因同浏览器服务不可用，仓库与本地记录先归档。S1仍保留该视觉复核，不能把本事故说成所有架构已验证。
