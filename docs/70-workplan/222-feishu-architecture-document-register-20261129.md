# 飞书 VX-KARDA 关键文档登记

> 2026-11-30最终同步完成：用户恢复飞书登录后，总索引、04批次、05验收、06 T1最终状态已更新并刷新验存；新增[07 T1–T5建设交付与待确认事项](https://vxturestudio.feishu.cn/wiki/NrJXwY8LKimtHRk9WtQcOGPEnnb)，标题、正文开头、U09/U11及末尾已刷新核验。此前工具故障与“待同步”描述均为历史，当前飞书交付同步已完成；真实业务/外部待确认项保持开放。


更新：2026-11-30。状态：原有云端架构文档已归档；T1–T5软件现已上线。飞书最终交付状态尚未同步，不能将旧云端“待实施”当当前状态。

## 总入口

- [VX-KARDA](https://vxturestudio.feishu.cn/wiki/IX2VwXyMhiHXTCkSGamcUvYRnFg)
- [架构与实施文档总索引](https://vxturestudio.feishu.cn/wiki/PdH7wiLT7iKaehkwVqqcm5oanLd)

## 文档映射

| 飞书文档 | 仓库依据 | 状态 |
|---|---|---|
| [01 产品定位、知识体系与运营团队职责](https://vxturestudio.feishu.cn/wiki/Fv0uwIwZXi9bd1kEXpKcTXWrnyb) | 30-design/370，按 ADR-004/390 修正的产品原则 | 协作阅读版已保存 |
| [02 架构决策 ADR-004 与方案取舍](https://vxturestudio.feishu.cn/wiki/XlAlwEcuNiqP66k7aMFcEF9Wnae) | 30-design/380；30-design/decisions/ADR-004 | Accepted 决策已归档 |
| [03 统一知识核心详细设计基线](https://vxturestudio.feishu.cn/wiki/IiytwpDEAi5WK2kr4h7cWo12nNS) | 30-design/390 | v1 设计基线已归档 |
| [04 统一知识平台实施批次与交付清单](https://vxturestudio.feishu.cn/wiki/GAqcwaYPYiGQdGkT9jhctK9nnnf) | 70-workplan/220 | 云端旧状态待更新；仓库T1–T5软件已上线 |
| [05 统一知识核心验收准则 A01–A26](https://vxturestudio.feishu.cn/wiki/KL7QwCN9fii4Q4kTgzxcAJpVnHf) | 70-workplan/221 | 云端验收状态待更新；软件自动通过，真实/外部待验 |
| [Karda 产品运营接口与配置要求](https://vxturestudio.feishu.cn/wiki/DQJ7wEy5WiZ6HSk1pmFcc9eKnQc) | 既有平台接入配置文档 | 保留原页，在索引引用 |

以上新增总索引与五份正文均位于 VX-KARDA 子页面目录。已通过浏览器刷新后检查开头、后半部分和末尾，确认云端保存；属于精炼协作阅读版，不宣称逐字复制 Markdown。

## 沉淀原则

长期沉淀产品原则、架构决策、当前详细设计、接口契约、实施批次及验收发布结论。过时草案保留历史追溯，临时日志、测试产物和重复过程报告不作为当前正本。真实密钥不进入飞书。

飞书用于协作阅读，仓库 Markdown 用于代码版本追溯；变更时同步两边。每个 T 批次完成后更新清单、证据、运行版本。架构已采纳与软件已实现必须明确区分。当前 T1–T5 未实施，本次没有修改代码、数据库、平台配置或触发 CI/部署。

## T1 实施记录补充

- [06 T1统一知识核心实施与验收记录](https://vxturestudio.feishu.cn/wiki/QyXqw00jWipJ0zkoa6acozpznWd)：223计划、400实现映射及650操作说明的协作版。已记录PR414与阶段验收，迁移部署与真实浏览器验收分别回填。


## 2026-11-30 收尾同步状态

- [x] 总批次、工程证据和未确认清单已汇总至[228](228-unified-knowledge-construction-closure-20261130.md)。
- [x] [229待同步包](229-feishu-closure-publication-pack-20261130.md)包含总索引、04/05/06更新要求及“07建设交付与待确认事项”正文，无密钥。
- [x] 云端写入及刷新核验：本轮完成；以下为先前失败历史。内置浏览器两次service_info超时；Windows Computer Use无法可靠确认浏览器URL，安全检查要求停止。未使用不明目标或声称保存成功。
- [x] 新07飞书URL：https://vxturestudio.feishu.cn/wiki/NrJXwY8LKimtHRk9WtQcOGPEnnb；位于VX-KARDA目录，总索引已回链。

原有总索引/01–06链接保留。未确认的真实用户、外部协议与业务验收均按229正文标记，不等于通过。用户本轮授权收尾与同步，无需再次请求发布同一批文档的批准；工具恢复且身份可用后继续执行既定同步。

2026-11-30 N1最终同步：07 NrJXwY8LKimtHRk9WtQcOGPEnnb第八节追加N1六项/R1/R2交付、PR425/CI/迁移/部署证据及真实验收保留项，页首当前版本修正v0.12.77/95b505c2。正文和页首均刷新验存；第七节为历史实施记录。
