# 自动化知识源连接器中心发布记录

自动化知识源连接器中心整板块完成：A1–A6及集中验证上线、逐项确认汇报共8项。

- A1 实例配置、不可变配置版本、AES-GCM加密凭据、首次连接/采集预览与启停。
- A2 Mozilla Readability+LinkeDOM+robots-parser静态网页、限定站点链接和Sitemap采集；同源路径范围与robots限制。
- A3 文档型JSON API点路径字段映射、稳定来源ID、URL/页码/offset/游标分页及增量cursor。
- A4 手动/定时同步、哈希/ETag/Last-Modified、持久逐页/逐项检查点、租约恢复、失败重试及暂停取消围栏。
- A5 全量完整扫描absence或显式删除候选，当前来源head/影响hash人工确认；失败/截断/缺失发现入口不推断缺失删除，拒绝旧运行覆盖新结果。
- A6 运营工作台、运行/错误/配置/操作历史、逐项来源版本和加工状态、来源恢复/生产/图谱入口。

入口 /assets/:kbId/connectors；管理API /api/kb/:id/automatic-connectors。来源落库复用现有版本、配额、加工、失效通知，不自动批准发布事实。

PR398合并aac2d03ae52ba6c1559b9879436850385e91b6c5。最终CI45994887156/扫描45994886493：1195应用+7Java零失败/跳过；精确主干CI45995496777/扫描45995496786通过。首轮唯一失败为新旧运行时间比较经JS毫秒舍入误判，已改数据库内部比较。阶段集中补充扫描原子回滚/源head绑定/旧预览拒绝/暂停取消及截断入口保护；未做本机全量或性能测试。

0046生产迁移45996076954于2026-11-27 20:08:48 Asia/Shanghai成功，102/102表。部署45996308092于20:17:48成功。线上health/ready确认v0.12.55/aac2d03a，db/redis/storageConfig/jena均ok；匿名管理GET/POST及来源接口401，工作台307。第三方声明文件/legal/automatic-connectors-notices.txt已随镜像发布，遵循现有登录门禁307（未改为公开端点）。

组件锁定：Readability0.6.0(Apache-2.0)、LinkeDOM0.18.12(ISC)、robots-parser3.0.1(MIT)，完整依赖integrity及许可原文保存；无自建HTML解析器、无页面脚本执行。

边界：首期公共HTTPS静态网页/站点/Sitemap及JSON GET API；DNS公网结果固定IP、TLS/同源路径/逐跳重定向检查，凭据不可读不可导出。每轮500请求页/1000来源/8MiB检查点/2MiB响应/正文200000字符。登录浏览器、JS渲染、验证码、专用SaaS及Arda实际接口契约独立；真实客户来源质量、独立浏览器点击/视觉和外部业务验收未验。全程无本地子进程/CMD/服务/浏览器/性能。

验收清单 docs/70-workplan/207-automatic-connectors-center-20261127.md；发布记录 docs/50-deployment/560-automatic-connectors-center-release-20261127.md。应用回退基线v0.12.54/b38ca071，新增表/审计保留。能力路线剩3未批准模块：本体建模、任务上下文组装、多模态理解。固定17主验收仍7完成/6进行中/4门槛，I1暂停。
