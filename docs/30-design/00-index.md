[Unified workbench and portal integration](490-unified-workbench-portal-integration.md): S1 approved; single dashboard/workbench, permanent workforce Opera marker, full connector configuration and audited core multimodal handoff.

# 30-design - Architecture, ADRs, domain design, DB schema

[Two management surfaces, unified configuration](480-unified-configuration-two-surfaces.md): product/tenant/library model without personal settings; all16 existing capabilities retained, selective override proposals, shared kernel and migration/acceptance design. Approved C1-C6 implementation delivered; actual release and retained acceptance items are recorded in workplan255.

[Public distribution and Agent services](350-public-distribution-agent-services.md): approved B architecture, tenant opt-in and immutable release authorization.

[Product workforce membership, multiple owners and product RBAC](340-product-operations-members-owner-rbac.md): platform owns product owner/member association; Karda owns business roles and scopes. Design pending implementation approval.

[Multimodal knowledge services](330-multimodal-knowledge-services.md): approved visual source/job/review/service center architecture, component selection and usage.

[Task context assembly and delivery](320-agent-task-context-center.md): approved recipe/service extension, evidence units, whole-envelope budget, current-authority checks and integration guide.

Design documents for this repo: architecture, architecture decision records
(`decisions/`), karda's domain design, and database schema docs.

Numbering: three digits throughout this directory (uniform digit count keeps the
lexical sort correct), bands per `docs/00-meta/10-docs-convention.md` section 3 -
`1xx` architecture and in-depth domain design, `2xx` external contracts and
schema refinement, `3xx` implementation. Ten-step gaps inside a band. The
platform repo's `{kind}_{domain}_{NNN}_{slug}` family is not used here.

| Doc | Scope | State |
|-----|-------|-------|
| [180-knowledge-graph-technology-selection](180-knowledge-graph-technology-selection.md) | Graph visualization, semantic/query engines, ontology validation, reuse boundaries and proposed integration stage | Comparison complete 2026-11-27; recommendation pending approval, no implementation |
| `170-semantic-persistence-adapter.md` | Existing-to-semantic mappings, publication/CAS and persistence constraints | K1b preparation only; no DDL or production wiring |
| `160-continuous-knowledge-architecture.md` | LLM Wiki-inspired continuous compilation, ontology, evidence-backed graph and Agent service | v1.0, current reconstruction design; implementation tracked in K0–K6 |
| `100-kb-model.md` | knowledge-base object model, dual templates, hierarchy, metadata, lifecycle state machines, library-level config surface | Draft v0.1, 4 open decisions |
| `110-processing.md` | offline processing pipeline: multi-stage parsing, templated chunking, vectorization and atomic commit, incremental update, controlled rebuild, retry | Draft v0.1, 4 open decisions |
| `120-retrieval-tools.md` | retrieval evaluation chain, cross-namespace union recall, visible-set cache, association manifest, v1 tool surface | Draft v0.1, 5 open decisions |
| `130-portal-shell.md` | portal shell vocabulary (工作区 / 导航栏 / 内容区 / 智枢), spacing constants, container-query column rule, DS typography baseline | v1.0, matches `portals/app/app/_shell/` |
| `140-assertion-model.md` | 断言模型 v2:Fact / Claim / Entity / Evidence,断言级溯源,Knowledge API 扩面 | 设计稿 v0.1,待 owner 拍板 §11(批次 15) |
| `150-page-architecture.md` | 页面层:首页归属、五类页面各自的头部契约、流程页四段式、动作按作用域分层。`130` 管空间,本文管页面 | v0.1 2026-08-27,**§2 首页归属待 owner 拍板** |
| `200-arda-channel.md` | Karda x Arda content channel contract (binding, delivery, incremental, tombstone delete, revoke cascade) | Draft v0.1, needs Arda-side alignment |
| `210-data-model.md` | karda_kb schema refinement (DDL <-> Prisma lockstep) | in repo |
| `220-connector-framework.md` | connector capability registry, binding lifecycle, ingest envelope | in repo |
| `230-runos-channel.md` | karda as a Runos capability supplier: kb-read/kb-write capabilities, the MCP endpoint, channel rules | v1.0 implemented 2026-08-18; Runos-side registration pending |
| `240-ops-read-models.md` | ops read-model tables (`processing_task` / `processing_task_stage` / `supply_call` / `supply_call_asset`) - the fact sources behind 加工管道 and 供给通道, which query no database today | Draft v0.1, awaiting review before DDL increment `0004` |
| `250-i18n-seam.md` | where language lives: the message catalog, the structure/language split, and the seam guard | implemented for the shell header, state vocabulary and the assets domain |
| `260-external-interfaces.md` | 对外调用面的单一登记册:接口 + 调用方式 + 实现状态。工具面清单从 `120` §6 迁来 - 它在那里漂过两次 | v0.1 2026-08-26 |

Product-level authority over these is `docs/20-specs/10-product-definition.md`,
itself under the positioning authority `docs/20-specs/30-agent-knowledge-blueprint.md`
(KD-017); conflict order is platform constraints (`product_110` / `product_210`,
platform repo) > the blueprint (positioning and direction) > the product
definition > these design docs.

Not yet present: karda's DB schema documents (`2xx` band) and the implementation
band (`3xx`). The schema docs must land together with `deploy/database/ddl/` and
the Prisma schema - `lint:data-design` is a hard gate on their lockstep.

## Subdirectories

- `decisions/` - architecture decision records (`ADR-NNN`, append-only, stable
  IDs). Unnumbered by org mandate (taxonomy section 4 pins this path); it is one
  of the two named exceptions in the docs convention section 4.

- `270-platform-lifecycle` - Karda 平台生命周期消费、本地不可改写引用及 ACK/对账边界。

- `280-durable-usage` - C3 持久业务计量、回执、自动排空及运维恢复。

- `290-public-entry` - Karda independent public entry, shared layout and action semantics.

- `295-access-events` - Durable invalidation outbox, replica cache versions and browser SSE.

- `300-capacity-enforcement` - Product capacity counting, concurrency and staged delivery.

- [310 平台功能贯通与真实状态](310-platform-functional-integration.md)：管理/消费权限、导航选择器和真实运营状态。

- [360 产品运营管理中心](360-product-operations-management-center.md)

- [370 产品运营团队与统一知识平台架构](370-product-operations-team-knowledge-architecture.md)

- [380 统一知识平台架构决策评审](380-unified-knowledge-architecture-decision-review.md)

- [390 统一知识核心详细设计基线](390-unified-knowledge-core-design-baseline.md)

- [450 N1运营执行与计量贯通实现映射](450-n1-operations-execution-metering-map.md)

- [460 N2 operations resource closure](460-n2-operations-resource-closure.md) - Atlas/Runos execution isolation and durable source ingestion; Storage contract pending.

- [470 N2 operations inventory adaptation](470-n2-operations-inventory-adaptation.md) - M3 scope, token, inventory/outbox, admission and acceptance.
