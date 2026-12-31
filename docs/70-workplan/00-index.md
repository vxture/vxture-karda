> 2026-12-31底座重构第一批：[261 B0能力保全与双面脚手架迁移契约](261-b0-refactor-baseline-20261231.md)。20项核心能力/原4组20入口/155表已映射，9项专项检查通过。FW2.2.3四包产物已核验，应用底座与平台对接直接基于FW，通用问题先修FW。B1范围已明确；未升级/部署。总计划见[260](260-ds-fw-foundation-refactor-plan-20261231.md)。

> 当前入口事故修复：[258 租户知识入口失效恢复](258-tenant-entry-recovery-20261202.md)，v0.12.95上线；用户实际Chrome经SSO恢复，匿名/失效Cookie门禁HTTP通过，最终视觉和飞书增量保留。

> 当前纠偏：[257 恢复原租户门户完整导航](257-s1-original-portal-navigation-correction-20261202.md)。v0.12.94已上线并实际验证，撤回S1原导航完成结论，恢复原组件和完整目录；S2/S3未批准。

> 本批已批准：[256 S1工作台与门户贯通](256-s1-workbench-integration-delivery-20261202.md)，S1.1–S1.6＋R1/R2软件整板块上线v0.12.93，原外部保留，运营知识Header常驻Opera；S2/S3仍未批准。

> 最新C交付：[255 双面统一配置管理中心](255-c-unified-configuration-delivery-20261202.md)。软件已上线，客户/两库/正式vxtpl消费通过；员工页面已补验，390px保留，v0.12.91最终发布证据及R2收尾见正文。

> 后续开发顺序正本：[254 软件后续批次计划](254-software-next-batches-plan-20261202.md)：C双面配置→S1工作台贯通→S2检索与任务上下文→S3变更运营；C1–C6＋R1/R2已批准并上线，S1已上线v0.12.93，S2/S3两批未批准。W04统一归S2，避免跨批重复。

> 当前配置设计：[480 双管理面统一配置体系](../30-design/480-unified-configuration-two-surfaces.md)，两面/三层/无个人基线，16项能力有限开放、共享内核及迁移已设计；字段开放已批准并实现，最终验收见255。[253](253-operations-tenant-configuration-functional-design-20261202.md)跟踪规划状态。

> 当前软件开发待办正本：[252 软件开发待办清单](252-software-development-backlog-20261202.md)，W01–W10、补查/决策、7组外部验收及S1–S3建议已登记；登记不代表批准实施。

> 软件开发主线已恢复：见[251 软件能力走查](251-software-capability-walkthrough-20261202.md)，10项问题分批处理；S1已批准、S2/S3待审批；员工会话已恢复补验，外部保留另列。

> 最新N4增量：[250 法规版本与逐题消费核验](250-n4-currency-consumption-verification-20261202.md)（2026-12-02）；21条权威文本一致、24项知识消费已逐项执行，Atlas原调用费用保留。

## N4 本轮公共内容与服务交付｜v0.12.89

[248清单](248-n4-contract-knowledge-operations-20261201.md)：两库公开、三任务服务激活、真实Jena45节点44关系、完整双库上下文与租户0210读取通过。现行性、24题逐题判断及Atlas原调用/费用核对未收口；N4整体继续。飞书已保存重载核对。

## N4 合同交易知识运营（2026-12-01）

[248 执行清单](248-n4-contract-knowledge-operations-20261201.md)：已创建法规原文与平台实务两库、接入21条2020公布文本和三类任务规范；实际Atlas调用待核对，原生逐段拆分暴露质量问题，本批补完整条文与原子批量候选处置。内容审核发布和消费验收仍进行中，未整体完成。

## N3 最终软件交付（2026-12-01）

[247 最终逐项清单](247-n3-advanced-capability-delivery-20261201.md)：N3.1—N3.6＋R1/R2软件整板块上线v0.12.88/cf4e7dcf，部署46659127410成功；1287应用＋7Java零失败/跳过；真实Jena、模型摘要/计量、图谱/实体/主题/订阅/撤回与文件导出通过。飞书最终保存重载核对。真实MCP/公网推送接收端及新增面板390px单列未验，N2例外/配置模式待定保留；下方为历史过程。

## N3 高级能力补齐阶段（2026-12-01）

[247 统一工作台高级能力补齐](247-n3-advanced-capability-delivery-20261201.md)：PR440 整体实现；阶段 CI 46645707358 已通过1287项应用＋7Java、零失败跳过。末次恢复/索引围栏补充及生产0063、发布、线上验证和飞书待完成。

## N3 最新交付状态（2026-12-01）

[246 实施验收](246-n3-single-workbench-delivery-20261201.md)：v0.12.85/7479d4e2上线，PR439；正式vxtpl直供、统一双身份工作台与反馈撤回通过。旧高级能力逐项适配/等价验收及真实MCP通道仍保留，不把路由跳转计为能力完成。配置模式待定，N2例外保留。

## N3 当前规划约束（2026-12-01）

[245 N3统一工作台规划修订](245-n3-single-workbench-plan-20261201.md)：ADR-005已批准，/operations仅保留运营准入与管理，知识功能统一/knowledge/...，禁止两套页面或业务代码；配置管理待定。N3静态走查及完整修订计划已完成，含N3.1—N3.6＋R1/R2、规范路由/身份上下文与V01—V16验收；用户已批准并已上线v85基础；完整高级能力补齐见247。

## N2 最新收口状态（2026-12-01）

当前权威清单：[244 N2-A～N2-E整体收口](244-n2-final-closure-approved-20261201.md)。软件v0.12.84已上线；双向退出隔离、公共消费、最小Jena和库存归集通过。OCR/向量原调用终态及成功结果待上游；完整成员快照只有Owner，普通成员实测缺身份；货币费用待确认。N2本次批准范围已收口，含用户批准的模型/结算/普通成员外部例外，最终费用继续待确认；不宣称例外验收通过。下方旧计划中的“待批准/待上线”等为历史记录，以各文档最新收口节为准。

[T1-T5 construction closure and pending acceptance](228-unified-knowledge-construction-closure-20261130.md): all five software batches released, current v0.12.76; real UI/external acceptance remains explicitly pending.

[Feishu closure synchronization pack](229-feishu-closure-publication-pack-20261130.md): exact update targets and publication text prepared; cloud write NOT completed because browser control failed URL safety validation.

[T5 layered product/tenant configuration approval plan](227-t5-layered-product-tenant-configuration-plan-20261130.md): T5.1-T5.6 + R1/R2 proposed, not approved or implemented; 16 acceptance scenarios and real consumer integration. T4 software released v0.12.75, real UI/external acceptance pending.

[T4 default-open Agent knowledge services approval plan](226-t4-default-open-agent-knowledge-services-plan-20261130.md): T4.1-T4.6 + R1/R2 approved; PR418 whole-module implementation/stage acceptance in progress.

[T3 collaboration and publication governance approval plan](225-t3-collaboration-publication-governance-plan-20261130.md): T3.1-T3.6 + R1/R2, software releasedv0.12.72/70753314 PR417,1251app+7Java,146tables; realUI/cross-realm person linkage/Feishu pending. Covers scoped multi-team collaboration, contribution merge, independent disclosure review and a single release authority.

[Accounts live operations authority integration](216-accounts-operations-interface-integration-20261129.md): user-authorized first step, platform14b8c4c/v0.33.19 fixed POST delegation; software checks and real employee/client configuration acceptance tracked separately.

[Approved public distribution and Agent service batch](215-public-distribution-agent-service-plan-20261129.md): D1-D6 plus R1/R2 Karda software delivered v0.12.62/94ea9ab7 PR405;1235app+7Java,0052migration121tables anddeployment passed. Real external acceptance and approved B1 content remain separate. Supersedes historical B-pending statements below.

# 70-workplan - Build plan and batch tracker

## Proposed product membership and roles alignment - 2026-11-28

[Platform product membership and Karda roles center](214-product-members-owner-role-plan-20261128.md): O1-O6 plus R1/R2. Multiple platform-assigned owners, platform member eligibility, product-defined roles/scopes and migration from local bootstrap. Approved product-side software delivered v0.12.61/523c9b73 PR404;1231app+7Java,0051migration117tables and deployment passed. O1 formal platform integration/live acceptance remains open; no draft endpoint calls. Supersedes old A2 bootstrap/grant source.

## Product operations and public knowledge plan - 2026-11-28

[Product operations, public distribution and business rollout](213-product-operations-public-knowledge-plan-20261128.md): proposed A1-A6 plus R1/R2 workforce product operations and public knowledge center; proposed D1-D6 plus R1/R2 customer distribution and Agent services; previously approved contract/trade content B1 resumes after those prerequisites. A Karda-side software released v0.12.59/cc829c17 via PR402; stage/main gates,0049 migration112tables and deployment succeeded. Workforce setup/live acceptance, model/OCR operations cost contract and automatic background dispatch follow-up delivered v0.12.60/bfda1925 PR403 (1225app+7Java,0050migration112tables,deploy46128120506 passed); external workforce/model-cost acceptance remains open; A is not fully accepted. B remains pending approval. Workforce identity never implies product authorization. Platform source/configuration/registration is outside scope; platform issues #757/#758 track the external contracts.

## Approved SME knowledge construction - 2026-11-28

[SME knowledge taxonomy, governance and staged construction](212-sme-knowledge-system-construction-20261128.md): eight-domain classification, public versus enterprise authority, source/interpretation/template layers; proposed B1 contract/trade knowledge and three Agent task services, K1-K6 plus R1/R2. B1 K1-K6 plus R1/R2 is owner-approved; content construction is pending the product public-knowledge operations prerequisite. Professional review remains a publication condition.

## Proposed next module - 2026-11-28: multimodal knowledge services

[Multimodal knowledge processing and evidence service center](211-multimodal-knowledge-service-center-20261128.md): M1-M6 plus R1/R2; documents/images/charts, long-PDF page jobs, visual provenance, structured review and Agent context delivery. M1-M6 plus both closeouts delivered v0.12.58/235e3e08 PR401; final gates,0048 migration and deployment succeeded. Audio/video and unverified automatic chart interpretation are explicitly outside this first stage.

## Proposed next module - 2026-11-28

[Agent task context assembly and delivery center](210-agent-task-context-center-20261128.md): C1-C6 plus stage release and itemized confirmation. C1-C6 plus both closeouts delivered v0.12.57/0bfc27f2, PR400. Karda consumes knowledge and models; Ontos owns ontology authoring. No Ontos implementation in this batch.

## Active knowledge platform reconstruction - 2026-11-24

[Proposed semantic graph index and query center](203-semantic-graph-index-query-plan-20261127.md): G1-G6 persistent Jena/TDB2, versioned builds, current authority queries, real graph/Agent integration, operations and migration. Pending owner approval; no implementation.

[Approved graph foundation stage and migration plan](202-graph-foundation-g6-jena-20261127.md): PostgreSQL authority + G6 + Jena; F1-F6 implementation and migration status. No Neo4j.

[Graph technology comparison and proposed next stage](../30-design/180-knowledge-graph-technology-selection.md): owner requested mature foundation reuse. G6 + Jena semantic stack recommended with PG authority; Neo4j/RDF4J alternatives compared. Documentation review only; integration and complete graph module still require an approved plan.

[Execution checklist with remaining counts](120-rebuild-execution-checklist-20261124.md): 7 major batches, 17 execution items (7 complete, 10 remaining); checkboxes distinguish verified implementation from full product acceptance. Owner now prioritizes functional completeness: P4 data foundation, compilation/review, Agent packages, graph exploration and maintenance subchains are implemented and incrementally released. Continue the remaining source, external-authority, performance and business acceptance work in the fixed checklist. K0b human review/independent quality acceptance moves before K6 pilot/cutover and no longer blocks local development.

[K0-K6 capability map and implementation plan](80-knowledge-platform-rebuild-20261124.md): owner authorized design, batches and implementation. First foundation merged in PR272; K0b public-source draft evaluation is in progress and human-reviewed business gold remains pending. Platform I1 stays paused.

[LLM Wiki source benchmark and adoption checklist](90-llm-wiki-source-benchmark-20261124.md): pinned upstream source, license boundary, capabilities and acceptance by batch.

[K0 audit, contracts and baseline](100-k0-audit-and-contracts-20261124.md): reusable code, source boundaries, reproducible lexical smoke report and external dependencies.

[Public-source evaluation preparation](110-public-evaluation-20261124.md): pinned historical regulation, 79 anchors, 60 draft cases, reserved split and reproducible retrieval diagnosis. Labels are not human-reviewed gold.

Project materials now include two original TJU DOCX attachments (5 sources/18 anchors in the new version), 12 additional cross-document drafts and [their actual lexical report](140-materials-lexical-draft-report-20261124.json). All 24 material-review entries remain pending. The original binaries reproduce the extracted paragraphs offline; no new runtime dependency or production API.

[Local component performance diagnostics](150-local-component-performance-20261124.json): raw samples for the real development lexical corpus and synthetic graph/short-text scales, with per-sample graph exclusion checks. Sequential warm-process component timings do not accept service latency, browser interaction or K0b.

JUNO original-to-correction history: 6 sources/24 anchors, 32 development drafts including 20 structural cross-document cases; [actual baseline](160-history-lexical-draft-report-20261124.json). Owner volunteered to review; original 24-case pack stays intact and eight additions have their own pending pack. No human decisions yet; independent holdout and full tender documents remain open.

[Offline source-evidence review canvas](170-evidence-review-prototype-20261124.md): actual public development sources, 25 nodes/32 drafts, exact excerpts and missed-Top5 highlighting, desktop/narrow layout and keyboard checks. A K0 interaction prototype; no production route, publication, review submission or K3 acceptance.

[Local browser measurements](180-local-browser-performance-20261124.json): 30 samples per workload on the 89-page PDF review prototype; cache-disabled reload and actual search/page/evidence interactions. Reproduction and limitations are in the review prototype document, section 6. This is neither service performance acceptance nor K0b completion.

K0b review tooling: regulation review pack (45 pending), plus three real project notice families/12 anchors (PR279, main CI45389646673 green). Proposed family partition excludes one reserved project before indexing/export; 12 new development draft cases remain pending human review. [Project lexical report](130-project-lexical-draft-report-20261124.json) measures retrieval only. Full documents, independent human acceptance and frozen holdout remain pending.

[K1b-P1 isolated publication protocol](../30-design/170-semantic-persistence-adapter.md): merged PR274/a678a37; main CI45375222183 and secret scan passed, 933 tests with zero skips including real PostgreSQL. Bounded event fingerprints, transactional CAS/replay and locked authority revisions, test-only schema; no production DDL or API wiring. K0b and full K1b acceptance remain pending.

[K1b-P2 existing-table read adapter](../30-design/170-semantic-persistence-adapter.md): service-role, read-only consistent snapshot; current local roles and attached same-workspace user libraries; frozen source hashes and exact native-text anchors. Platform admission and published relation provider remain mandatory injected dependencies, without production OBO/API wiring. Independent PostgreSQL acceptance required; K0b and full K1b remain pending.

## Current integration closure - 2026-11-23

Current authority: [I0-I6 integration closure](70-integration-closure-20261123.md).
Progress:I0 COMPLETE;I1/I2/I5 IN PROGRESS-PARTIAL;I3 PARTIAL/EXTERNAL BLOCK;
I4 EXTERNAL BLOCK;I6 NOT COMPLETE. See the explicit completed/open checklist.
Production:v0.11.8/01e7065a,approved run45119134160 succeeded after DDL0015.
Canonical readiness passes; four public plans published,annual10months,Free
retired. Owner admission/roster accepted; prior logout/workforce isolation,
Arda-to-Karda idle logout and original-download hash evidence retained.
Synthetic member/role revocation,full visibility trace,live message recovery,
OBO and remaining C2/C3/gauge/lifecycle checks remain open.

Owner excludes old ingestion/index/retrieval/answer work for reconstruction.
Mark old unfinished functions reconstruction-replaced,not accepted. Atlas147
remains external history,not a current integration closure blocker. Generic
AI attribution/credit contracts stay in I5. Both legacy hosts still serve200;
managed retirement remains platform721/727. Do not edit platform source/variables.

Delivery evidence: [30-delivery-record-20261122](30-delivery-record-20261122.md).
Historical P0-P9 details: [20-rectification-batches-20261122](20-rectification-batches-20261122.md).

See [10-platform-alignment-20261122](10-platform-alignment-20261122.md) for the
verified v0.10.3 baseline, initial contract gaps, first logout corrections and
ordered implementation batches. The historical tracker below retains the state
at each earlier delivery; its old bootstrap/blocker rows are not current proof.

Karda's build plan. Each batch is one PR with machine-checked acceptance.
Authority for the inherited part of the plan: platform repo
`docs/30-design/product_240_repo-template.md`; for the karda product part, this
repo's `docs/20-specs/` and `docs/30-design/`.

## Batch 0 - instantiation (inherited baseline)

| Item | Acceptance | State |
|------|-----------|-------|
| Instantiate `vxture-template` as product code `karda` | no `__PRODUCT_CODE__` / `@product-code` token remains; derived names literal throughout | done 2026-07-22 |
| Governance shell (root files, secret hygiene, SCA gate, docs skeleton, guardrails) | `check-docs-numbering.mjs --strict` exit 0; `gitleaks detect` 0 hits; osv scan clean | inherited |
| Platform integration layer C1/C2/C3 + business-face DB baseline + offline verification pages | offline Mock-green | inherited |
| Tag-to-env deploy pipeline (`deploy`/`build`/`rollback`/`db-init` + `tailnet-ssh-connect`) | authored; verified in the template against a live demo instantiation | inherited, unexercised for karda |

Inherited artifacts are rigid: they arrive already accepted in the template and
are not re-litigated here. What is NOT inherited is anything repo-specific -
GitHub repo, environments, secrets, and platform registration all start empty.

## Batch 1 - repo bootstrap (not started)

| Item | Acceptance | State |
|------|-----------|-------|
| GitHub bootstrap per `docs/50-deployment/20-github-bootstrap-checklist.md` (public repo, first-push `main`, one CI run, THEN apply `main-ruleset.json`) | five required checks green on `main`; ruleset active | **done 2026-07-22** - ruleset `19556856` active with all five contexts; `main` green at `40dd18d` |
| `ALIYUN_ACR_NAMESPACE` repo variable (governance section 6: read from `vars`, never hardcoded) | `build.yml` registry preflight passes | done 2026-07-22 = `vx-foundation` |
| Dependabot registry credential (`.github/dependabot.yml` `registries:` block) | npm update runs stop failing `private_source_authentication_failure` | done 2026-07-22 |
| Platform-side registration **segment A** (directory row, tier seeding, `karda` production OIDC client, C2 credentials, C3 signing secret) | credentials issued and usable by the runtime | **landed in production 2026-07-23** (platform letters `30-2607230000` / `40-2607230130`): product row, OIDC client, five DRAFT plan skeletons. Follow-ups open in `80-liaison/50-2607230957` - see below |
| Production deploy target allocated: worker-02, `/srv/md0/karda`, port 3240 (was 3233, reallocated 2026-07-24; beta 3241 reserved) | port free; edge conf and `.env.example` carry real values | done 2026-07-23 (owner); port reallocated 2026-07-24; **host cutover 2026-07-26** - host `.env` `APP_PUBLISH_PORT` 3233->3240 and `karda-app` recreated (same image `sha-2af1e38`), now publishing 3240 |
| `production` GitHub Environment + required reviewer + deploy target secrets | a `v*.*.*` tag pauses for approval and resolves the right host | done 2026-07-23; **secrets reorganized 2026-07-27** - host-pointing secrets are now org-level `DEPLOY_WORKER02_*` (HOST/USER/PORT/KNOWN_HOSTS/SSH_KEY/SSH_KEY_PASSPHRASE, shared to the worker-02 repos, `#54`); `DEPLOY_DIR` stays per-repo |
| Platform-side registration **segment B** (edge vhost -> `vx-worker-02:3240` [reallocated 2026-07-24, was 3233], `product_webhooks` delivery address, secret transport) | vhost live; `production` secrets complete | sent 2026-07-23 (`80-liaison/40-2607230909`); port change re-sent 2026-07-24; **edge closed 2026-07-26** - edge on 3240, host cut over, `https://karda.vxture.com/api/health` 200. Remaining `product_webhooks` delivery-address registration folded into **segment C** (`80-liaison/120-2607261820`) |
| **`v0.2.0` shipped to production 2026-07-26** (Console + `write_document`/`create_entry` + processing runtime): `karda.vxture.com/api/health` reports `version=v0.2.0` (`sha-21cfc6b`), `/console` 200, three channels green. Deploy image-pull hardened for the China host (ACR-primary, skip-unchanged, base-image-if-missing, one-latest prune; `#48`/`#49`) | first user-visible release live | done - segment C letter (`120`) queued for the platform: webhook-address + metric-key registration + inert-secret cleanup |
| Owner-transported secrets: **`DEPLOY_WORKER02_SSH_KEY` + `DEPLOY_WORKER02_KNOWN_HOSTS`** (org-level since 2026-07-27) | first `v*.*.*` tag can deploy | done 2026-07-23 |
| **First production deploy** | stack live, health 200, VERSION traceable | **done 2026-07-23** - `v0.1.1` at `sha-2af1e38`; `v0.1.0` failed on a mangled `DEPLOY_DIR` and an empty host `.env`, both fixed |
| C2 channel live against the real platform | authenticated probe returns a valid envelope | **done 2026-07-23** - 200 with the unsubscribed envelope; 401 without a token and with a wrong one |
| C1 login loop end to end | a real authorize -> token exchange succeeds | blocked on the edge vhost (segment B) - `/auth/login` already 307s to the issuer correctly |
| Business-face DB structure via `db-init.yml` | `data.database.reachable=true` | **done 2026-07-24** - `db-init apply` (run `30086025097`, pinned `322e016`) applied `baseline -> 97 -> 98 -> incr/0001` to `vxturebiz_karda_prod`; post-apply assertion "20 declared, 20 exist"; `karda_svc` password set. This is also the go-live of the chunk-versioning domain migration (below) |
| Host-side `.env` at `/srv/md0/karda/etc/.env` | app starts configured | done 2026-07-23 - 26 keys, mode 600; written directly to the host. `ENV_FILE_BASE64` stays unused by design |
| Tier -> entitlement/quota mapping for the platform to publish the five DRAFT plans | platform admin publishes real `features`/`quota` | blocked on `20-specs/10-product-definition.md` reaching v1 - its section 11 still carries 7 product-level decisions, two of which drive quota semantics |
| Beta tier (`beta` Environment, `beta-*` trigger and routing, env-aware paths, `karda-beta` OIDC client) | `beta-*` tag routes to the beta environment | deferred - TD-001, awaiting the dedicated beta server |

**Tiering, to keep it straight**: beta + production is the standard deployment
model for every vxture product and karda follows it. During the development phase
every product deploys **straight to production**, so only the production half is
wired; beta is a reserved release channel that gets **its own separate server**
later. That is a phase-and-hardware deferral, not an opt-out - TD-001 tracks it as
an unfinished item, not an accepted deviation.

## Batch 2 - docs convention + karda product definition and design

| Item | Lands in | State |
|------|----------|-------|
| Repo docs convention (org taxonomy section 3 delegates in-repo organization) + guardrail rewrite (file names, directory names, README whitelist) | `docs/00-meta/10-docs-convention.md` | done 2026-07-22 |
| Report the taxonomy audit findings to the platform line (8 standing gaps, 4 decisions requested) | `docs/80-liaison/10-2607221756-karda-taxonomy-findings-DONE.md` | closed 2026-07-22 - all landed in 070 batch 5 |
| Re-align the convention and guardrail to 070 batch 5 (TD register to the newly pinned `10-tech-debt.md`, path-keyed `DIR_EXEMPTIONS`, sequence/keyed subdirectory model) | `docs/00-meta/10-docs-convention.md`, `scripts/guardrails/` | done 2026-07-22, zero deviations |
| Product definition (what karda is, surfaces, business rules) | `docs/20-specs/10-product-definition.md` | Draft v0.4 in repo |
| Knowledge model / processing / retrieval / arda-channel design | `docs/30-design/{100,110,120,200}-*.md` | Draft v0.1 in repo |
| Resolve the open decisions carried by those drafts | `docs/20-specs/20-decisions.md` (register, authority) | **A/B groups ratified 2026-07-24** (KD-001..016 - all karda-alone design + params); C group external (Atlas / platform); D group owner-pending (KD-201..204). The "who can decide" split below is the original framing - the register now holds the rulings |
| Arda-side alignment on the content channel (5 items; `200-arda-channel` stays v0.1 until answered) | `docs/30-design/200-arda-channel.md` | sent 2026-07-22 (`80-liaison/30-2607222338`), awaiting reply |
| Decisions taken along the way | `docs/30-design/decisions/ADR-NNN-*` | todo |

### Who can decide the 25 open items

Sequencing follows from this split, not from document order: anything with an
external round trip goes out first, because its clock only starts when the letter
does. Karda-internal items compete for our working time, not for waiting time, so
they run in parallel rather than after.

| Decider | Items | Examples |
|---------|-------|----------|
| karda alone | ~11 | chunk defaults, `filterable` field ceiling, recall parameter baseline, tool-surface boundary |
| arda line | 5 | all of `200-arda-channel` section 12 - **sent** |
| platform / L0 | 4 | visible-set invalidation event contract (`product_310` defines it), private-library retention, instantiation metering, the Arda/Karda boundary ruling |
| atlas line | 1 | parsing-model deployment affinity (batch interface + co-located workers) |
| ontos line / L3 direction | 2 | graph instance ownership, first P-tier knowledge package selection |

The org domain-code registration for `karda` (taxonomy section 5) landed on the
platform side (branch `docs/register-karda-domain-code`). It governs karda
documents that stay in the PLATFORM repo; it does not apply inside this repo.

Unblocked 2026-07-22: `220` is free (vxtpl moved to `940-vxtpl`, the out-of-tier
band), so karda's platform-side spec directory `vxture/docs/20-specs/220-karda/`
can be created whenever there is platform-perspective content to put in it.
Nothing forces it yet - per taxonomy section 6, a product with no real specs to
host does not pre-create an empty directory, and karda's specs currently live
here, not there.

Still staged in the git-ignored `temp/`:
`product_110_amendment_user-dimension.md` - a platform-repo document (it is a
draft amendment to `product_110_sharing-isolation.md`), so it does not land here.

## Product development plan (batches 3-8)

The platform integration layer is done and verified end to end (see the batch-1
rows and `80-liaison/60-2607231722`). What follows is karda's own domain.

### The one thing that decides the shape of this plan

**Atlas gates two of the four largest domains.** `110-processing` section 4 states
the iron rule - "there is no second model host outside Atlas" - so parsing models,
OCR, table structure, embedding, rerank and generation all leave karda and land on
Atlas. karda hosts no model runtime at all, deliberately unlike RAGFlow.

The Atlas request (`80-liaison/70`) was answered on 2026-07-24 (`90`), and the
answer reshaped this plan more than a contract document would have. Atlas is not
yet an independent product - it is the combined `@vxture/service-model-platform`
inside the platform repo - and of karda's four asks, **only A4 (generation)
exists**. A1 embedding, A2 parsing models, and A3 rerank are **not built**: the
gap is capability, not documentation, so it cannot be closed by writing a
contract. Those await Atlas's own design-and-build schedule.

The consequence for sequencing: "wait for the Atlas contract" was the wrong
frame. What actually blocks is embedding (A1) - without it a chunk cannot enter a
vector index and retrieval has nothing to recall. So batch 5 and 6 each split
into a part that needs no Atlas capability we lack (storage, orchestration, the
BM25 and answering paths over the live A4) and a part that waits on A1/A3. The
former proceeds now; the latter is explicitly parked, not mocked-then-forgotten.

### Dependency map

| Domain | External dependency | Can start now? |
|--------|--------------------|----------------|
| Asset layer (objects, metadata, state machines, templates) | **none** | **yes** |
| Processing pipeline | Atlas (parsing models + embedding) | skeleton yes, real runs no |
| Retrieval | Atlas (rerank + generation) | skeleton yes, real runs no |
| Connector framework | **none** - `poll` is the default capability, so a connector needs no cooperation from the source beyond the five invariants | yes |
| The *arda* connector specifically | arda line (`80-liaison/30`, unanswered; urgency corrected in `80`) | no, but nothing else waits on it |
| C2 cache invalidation event | platform `product_310` | TTL fallback works meanwhile |
| Tool surface (7 tools) | the domains beneath it | last |

### Batches

| # | Scope | Blocked by | State |
|---|-------|-----------|-------|
| 3 | **Domain data model** | nothing | **done** (#19) |
| 4 | **Asset layer**: KB/Folder/Document/Entry store+service, dual templates, filterable whitelist, both state machines, HTTP API | batch 3 | **done** - state machines + metadata (#25), KB ownership/store/service (#27), presets+seed (#30), content layer (#31), HTTP routes (this PR). 134 tests |
| 5a | **Processing pipeline** + queue/worker + object storage: five-stage model, failure taxonomy, fast-path parser, chunking, orchestrator, three-tier queue with org cap + per-KB serial window, worker mapping outcomes to doc state | nothing (deep parse=A2, embed=A1 stubbed) | **done** - 52 tests. Object storage + upload live (#36); queue worker live. **Chunk-commit atomic-replace persistence done (#38) and its versioning migration is LIVE in `vxturebiz_karda_prod` (2026-07-24)**. **Runtime wiring partly built (2026-07-24): singleton queue + content sink + resolver + enqueue-on-upload + internal-token tick endpoint (`POST /api/kb/processing/tick`)**. Remaining deferred (TD-007): an external scheduler driving `tick`, IR persistence, and KB-level embedding-model/params sourcing |
| 5b | **Vectorization**: embed chunks via Atlas | **Atlas A1 unimplemented** (KD-107) - the hard block; nothing to embed against | **done 2026-08-18** - Atlas /v1 shipped A1; `AtlasEmbedClient` + `chunk_embedding` store (ADR-002) + resume lever built. Activation = env + db-init `incr/0003` + Atlas grants (see the 2026-08-18 section) |
| 6a | **Retrieval evaluation chain, non-embedding parts**: scope resolution + whitelist floor, visible-set cache (event + TTL), RRF, degrade contract, and `karda.ask` over the LIVE Atlas A4 | A4 live (KD-108) | **done** - 37 retrieval tests. Whitelist holds through both degrade paths; real BM25 engine + vector recall deferred (TD-008) |
| 6b | **Vector recall + unified rerank**: dual-path RRF, cross-namespace union, rerank | **Atlas A1 + A3 unimplemented** (KD-107, KD-102) | **done 2026-08-18** - `VectorRecaller` (second recaller, KD-107 model lock, self-degrading) + `AtlasReranker` (A3, cap 100, order-only scores) through the existing chain seams |
| 7 | **Connector framework**: Binding lifecycle, poll/notify delivery, tombstone delete, revoke cascade. Arda first, an external doc source second | nothing structural (`220` + `binding` table landed) | arda connector waits on arda reply |
| 8 | **Tool surface** (`karda.*` seven tools, S2S gateway, OBO-only gate, `/.well-known/vxture-tools`) **+ Console** | 4, 6a | tool surface **done** - 32 tests; read tools wired, write tools gate correctly then not_implemented (TD-009). Console + recall testing deferred |

### Next phase - the A1-wait window (sequenced 2026-07-24)

The binding constraint is **Atlas A1 (embedding)**. The pipeline is
embed-before-commit (110-processing 6), so no chunks land until A1 exists - a
document flows fetch/parse/chunk and **parks at embed** by design, losing
nothing. So the core RAG flywheel cannot produce real data yet. Strategy for the
wait window: build karda into a complete, demoable product for everything
**except vector search**, so the day A1 lands the flywheel turns with no new
plumbing - 5b/6b drop into seams that already exist and are tested.

Design is NOT the blocker: the register's A/B groups (KD-001..016) were all
ratified by the owner 2026-07-24 (`20-specs/20-decisions.md`), so every track
below has its design inputs. What remains is the owner D-group (KD-201..204) and
the external C-group (Atlas A1/A2/A3, platform `product_310`/`product_110`) -
neither blocks the tracks below.

**Build track (owner endorsed all four, 2026-07-24), in execution order:**

| # | Track | Why here | Blocked by |
|---|-------|----------|-----------|
| 9 | **Tool-surface write backends** (TD-009) | most contained; `write_document` now creates + enqueues on the runtime just wired (#42); completes the agent-facing write path | nothing |
| 10 | **Console** (library + document management UI) - **9a/9b landed; Console UI landed 2026-07-26** at `/console`: libraries index (list + create), library detail (upload -> document list with content-state + A1-park hint, delete), the sharing ladder (private/workspace/organization, server-gated), and the governance switch. Client pages over the existing kb HTTP API; pure label/format logic in `_lib/format.ts` (unit-tested). Deferred: folders UI, processing-template choice on create, structured-entry authoring. **The search/ask surface landed 2026-08-18** (`/console/search` over new session routes `POST /api/kb/search` / `/api/kb/ask` + `console-retrieval.ts`): scope = whole visible set by default, library chips narrow within it, results carry snippets, ask renders the cited answer; degrade/partial states surfaced. Un-metered by design (first-party surface; Atlas costs still meter at Atlas under the call's taskId) | turns the finished-but-headless asset layer into a demoable product - the core "upload -> classify into graded libraries -> set per-library sharing" surface (KD-016); the one thing a stakeholder can see and validate | nothing (KD-006 keeps publish/govern/delete in Console, not tools) |
| 11 | **Connector framework** (batch 7) - **11a landed 2026-07-27** (no schema): the framework spine - the connector **capability registry** (`change_detection`/`delivery`/`fetch`/`reconcile`/`delete_signal`, arda registered, degradation analysis + the I4 delete-invariant check); **Binding lifecycle** (store over the existing `binding` table + service: create/pause/resume/revoke state machine, backfill->incremental, connector-known + uniqueness rules) with OBO owner-gated routes `POST/GET /api/kb/:id/bindings` and `POST /api/kb/:id/bindings/:bid` (pause\|resume\|revoke); the minimal **ingest envelope** parse/validate (upsert bytes-XOR-ref, delete-by-stable-id). **11b landed 2026-07-27 (no schema)**: the connector data-plane over the existing `document.source_ref` (JSON, immutable) + `idx_document_source_doc_id`. `ingestEnvelope` applies an envelope - upsert is a **supersede** (tombstone the prior live row via the writable `content_state`, insert the new one, enqueue on the backfill/sync tier), an unchanged hash is an idempotent ack, delete tombstones by stable id; `revokeCascade` moves every live connector doc of a revoked binding out of recall (wired into the revoke route). Ingest endpoint `POST /api/connectors/ingest` (INTERNAL_JOB_TOKEN). `fetch=direct` (inline bytes) stored now; `fetch=ref` parks the record until the fetch client lands. Deferred: the poll scheduler + the arda-specific `fetch=ref` retrieval (waits on arda) | external ingestion skeleton: Binding lifecycle, poll/notify, tombstone, revoke cascade; arda connector plugs in on arda's reply | nothing structural (KD-013/014 set); arda connector waits on arda |
| 12 | **Governance / verification runtime** - **runtime landed 2026-07-26**: `GovernanceService` (verify a document/entry -> stamps verifier + verifiedAt + expiresAt from the library interval; refuses when governance is off or synced-content is exempt) and the interval-expiry `sweep` (lapsed `verified` -> `stale` via `evaluateExpiry`, never fabricating a stale when a library has since turned governance off). Surfaced the verification columns on the content rows + `default_verifier`/`default_verify_interval_days` on the KB row (no DDL - already in schema). Routes: `POST /api/kb/:id/documents/:docId/verify` (assigned-verifier-or-admin gated), `POST /api/kb/governance/sweep` (INTERNAL_JOB_TOKEN, drainable like usage flush), KB `PATCH` extended for verifier assignment. Pure logic (`state.ts`) unit-tested end to end. **Console surface (12b) landed 2026-07-27**: verification badges on documents (unverified/verified/stale), a Verify/Re-verify button (shown when governance is on), and the library governance config (assign default verifier + re-verify interval) in the library detail. Deferred: a cron trigger for the sweep endpoint | `verified/stale` transitions, verifier assignment, interval-expiry sweep - the enterprise-trust layer; asset + retrieval already leave the state-machine seams | nothing |
| - | **BM25 recall engine** (TD-008) - **built 2026-07-27**: pure Okapi BM25 (`bm25.ts`) + `RecallCorpus` port (in-memory + Prisma over indexed chunks/entries) + `Bm25Recaller` behind the chain's `Recaller` seam; 12 tests. Chunk side is empty until A1 commits chunks, but the engine + path are live. Remaining to unblock search/ask end-to-end: the C2 visible-set fill + route-wiring (recaller + A4 generation) | staged LATE, just before A1 - it has no real chunks to index until A1, so building it earlier indexes nothing | real payoff gated on A1 |
| 13 | **Three-plane A4 integration - consumption side** (control=platform / capability=atlas / consumption=karda) - **karda side done 2026-07-27** (#68): the **S2S token-exchange caller** (`atlas-token.ts`, RFC 8693 service mode) mints an `aud=atlas` RS256 bearer from karda's own confidential client against the platform IdP - `requested_context={org_id, workspace_id}`, no `subject_token`, 300s/no-refresh, cached per `(org, ws)` with a 30s margin - and is **wired dynamically into `AtlasA4Client`** (mints per call from the request's org/ws, dropping the static token; #67's base/auth correction stays). `ask.ts`/`ask-tool.ts` thread `workspaceId` as the service context. New `atlas-token.test.ts` + updated `generation.test.ts`; 332 tests green. Corrects two now-stale `140` premises (platform token-exchange issuance IS in production; Atlas host IS registry-confirmed on vx-worker-02 port 3100) and re-pings the atlas line in `141`. **karda's blockers are fully cleared**; a live call turns on `ATLAS_BASE_URL` + `ATLAS_ASK_MODEL` alone once the atlas line confirms `141` items 1-3 | karda task 2 of the cross-product task table - the buildable half of the A4 link, independent of Atlas's own schedule | nothing (all karda-side prerequisites met) |

**Decision track (parallel, owner):** ratify D-group **KD-201..204**. **KD-202**
(private-lib retention) and **KD-203** (instantiation/archive metering) gate the
tier -> entitlement/quota mapping the platform needs to publish karda's five
DRAFT commercial plans; **KD-201** (first P-tier package) is a product-direction
call. Recommendations sit in `20-specs/20-decisions.md` section 3.

**Atlas replied 2026-07-27 (issue #70)** - answers `100`/`140`/`141`. Endpoint
`POST /model-platform/chat` + verify-side RS256/JWKS **confirmed** (matches karda's
built client); model selection is via `taskProfile` (auto-adapt: send a label, not a
`modelCode`) or the tenant-filtered list `GET /model-platform/models?tenantId=`
(#70 §6); 429/403 error contract final (`RATE_LIMITED`/`QUOTA_EXHAUSTED`). This
re-shapes the two karda-side A4 tasks:

- (a) **`taskProfile` auto-adapt wiring** is now **buildable** (§6 delivered the
  mechanism) - no longer blocked. The user-facing "pick a model" UI over the model
  list is a later Console surface.
- (b) **the live `karda.ask` <-> A4 call** no longer waits on Atlas: per #70 §5 the
  platform token-exchange has been live since 2026-07-12; the sole residual is
  whether **Atlas's product registration ran in production** (`product.products`
  row + `aud=atlas` OIDC client mapping) - a **platform-line** confirmation, filed
  as `vxture/vxture-platform#145`, **confirmed 2026-07-27** (`aud=atlas` is now a
  mintable audience). The caller, the client wiring, and the whitelist/degrade path
  (6a) are all built and tested.

  **Live E2E verification (2026-07-27, on worker-02):** proved the whole
  karda -> platform -> Atlas S2S chain works. Along the way it (i) caught + fixed a
  real bug in karda's token caller - it sent the context as a JSON
  `requested_context` blob; the platform wants separate `org_id`/`workspace_id`
  fields (`#74`); (ii) surfaced a D2 coverage gap, resolved when the owner added a
  karda **free subscription** (`vxture/vxture-platform#147`, closed - not a bug).
  With that, the `aud=atlas` token **mints** and Atlas **accepts** it: a
  `/model-platform/chat` call with a dummy code returns `404 MODEL_NOT_ROUTABLE`
  (past auth), confirming endpoint + contract + error semantics.

  **LIVE 2026-07-28** (`vxture/vxture-karda#76` closed). The Atlas-side blockers
  cleared in sequence via live iteration on `vxture/vxture-atlas#47`: a missing
  `model_grants.task_profile` column (migration), a per-tenant technical grant
  (admin-created, no tier auto-mapping), and a `modelCode`-verbatim-as-upstream-
  `model` bug (Atlas re-registered literal upstream IDs). All three registered
  models then generated real content (`doubao-seed-2-0-lite-260428`,
  `doubao-seed-2-0-pro-260215`, `glm-5.2`). Go-live took a **redeploy**, not just an
  env change: the running prod image (v0.2.2, commit #61) predated the feature, so
  `ATLAS_BASE_URL` activated nothing until **v0.2.3** (`sha-5a30f90`) shipped the
  token-exchange code. Now `POST /api/tools/ask` returns a `200` `AskToolResult`
  (generation client active) instead of `501`. `ATLAS_ASK_MODEL=doubao-seed-2-0-lite-260428`
  on the host. A grounded answer just needs indexed content (data, not integration).

**On A1 landing:** 5b (vectorize) + 6b (vector recall + rerank) complete the
flywheel through the tested seams; BM25 (TD-008) lands alongside for the
dual-path RRF.

### 2026-08-18 - A1 landed: the flywheel is built (Atlas /v1 alignment + 5b + 6b)

Atlas v0.24.0's consumption face now serves ALL four `/v1` capabilities
(chat/embed/rerank/parse - the Atlas interface doc set, plus letters
karda#100/#101/#102). That dissolved the plan's binding constraint, and the wait
window closed exactly as designed - 5b/6b dropped into the prepared seams:

- **/v1 contract alignment**: a shared Atlas core (`kb/atlas/client.ts`) speaks
  the error envelope `{code, message, retryable, retryAfterMs?}`; `taskId` is
  now sent on EVERY Atlas call (required since Atlas v0.15.0, #101) - tools
  accept a caller-threaded `task_id` and fall back to a per-call work-unit id;
  processing uses the stable `karda:ingest:<docId>`. Error branches key on
  `QUOTA_EXCEEDED`/`retryable`, never the never-thrown `QUOTA_EXHAUSTED`
  (#100); `retryAfterMs` is read null-safe (known Atlas defect).
- **5b vectorization**: `AtlasEmbedClient` behind the orchestrator's
  `EmbeddingClient` port; per-KB model lock (`KB.embedding_model`, fallback
  `ATLAS_EMBED_MODEL`; no model configured = park, never a guessed vector
  space); background tenant resolution via `vx_provision.app_instance`; vectors
  persist to `karda_kb.chunk_embedding` (ADR-002) atomically with the chunk
  commit; `POST /api/kb/processing/tick {"resume": true}` wakes the parked
  fleet and re-enqueues `processing` documents lost to a restart.
- **6b dual-path recall + rerank**: `VectorRecaller` (cosine, model lock,
  self-degrades to [] so an Atlas outage means lexical-only search, never a
  namespace failure) + `AtlasReranker` (cap 100 defensively enforced; scores
  are ORDER-ONLY per Atlas #89 - no absolute-threshold rules).
- **Port R3 (#104)**: container/dev/compose ports unified on 3240;
  `check-port-consistency.mjs` guards it in quality-gate.

**Activation checklist** (rewritten 2026-08-19 per KD-018 - selection moved
from env config to Atlas authorization): (1) db-init `apply` with
`incr/0003_chunk_embedding.sql` - **done 2026-08-18** (run 32140006415);
(2) Atlas-side: label karda's tenant grants with the three task profiles -
`karda.embed` (embedding-3 today), `karda.rerank` (rerank-v1),
`karda.ask` (the chat model of choice) - requested in the karda->atlas
liaison issue; NO karda host env for models (break-glass pins only);
(3) `tick {"resume": true}` to index the parked fleet; then verify
`karda.search` returns dual-path results.

### 2026-08-18 - the Runos channel (batch 14: karda as a capability supplier)

Owner direction: the capability platform gets knowledge READ and WRITE. Built
per `docs/30-design/230-runos-channel.md`:

| Item | State |
|------|-------|
| MCP endpoint `POST /api/mcp` (stateless Streamable HTTP; initialize/ping/tools list+call; bearer auth 503-fail-closed) | done 2026-08-18 |
| Tool surface = the registration contract: `karda.kb-read` (search/ask/list_kbs) + `karda.kb-write` (write_document/create_entry), snake_case ops, one endpoint | done 2026-08-18 |
| Channel rules: service-mode with org/workspace in arguments; `kb_ids` = required preset merge (product_110 D5, now also wired on the direct channel); service-mode writes land as processing/draft only (governance ladder, product definition section 15) | done 2026-08-18 |
| Shared backend assembly (`kb/tools/backends.ts`) - one knowledge service behind both channels | done 2026-08-18 |
| Mint `RUNOS_CHANNEL_TOKEN` -> karda host env -> Runos credential vault (promote hard-gates on the binding) | ops, pending |
| Register capabilities + endpoint in Runos (opera), promote to stable, grants for consuming agents | ops + runos line, pending |
| Liaison letter to runos: registration request + caller-identity-forwarding and endpoint-base questions | **sent 2026-08-18** - `vxture-runos#156` |

### 2026-08-18 - positioning uplift (KD-017): the Vxture Agent Knowledge Platform

The owner's blueprint (2026-08-18) elevates karda's positioning from "enterprise
knowledge capability domain" to **the shared knowledge infrastructure for AI
agents** - one of the five agent-infrastructure planes. Landed as
`docs/20-specs/30-agent-knowledge-blueprint.md` (positioning authority) +
`10-product-definition.md` v0.5 (statement rewrite, blueprint<->implementation
vocabulary mapping, v2/v3 roadmap alignment) + KD-017 in the register;
propagated to README / CLAUDE.md / package.json description.

**What the uplift adds to the roadmap (v2 per definition §9, no new v1 scope):**
knowledge-asset model (Fact / Claim / Entity / Event / Evidence - closes the
assertion-level provenance yucer asked in #103 Q14), Contextualization +
extraction stages in processing, Knowledge API widening (retrieve / get /
browse / find_entity / get_evidence / get_context on both channels), Atlas A2
deep-parse wiring, Web/External connectors. RAG is a mechanism, not the product
boundary; chunks are an intermediate product, not the core model.

### 2026-08-18 - provenance + seed + the Console retrieval surface

| Item | State |
|------|-------|
| Row-level provenance filled on every write path: `created_in_product` + `created_by` threaded through content-store -> upload -> write_document / create_entry / Console upload (S2S act.sub; "runos" on the Runos channel; "karda" + session sub on Console). Corrects the gap admitted in the #103 Q14 reply | done 2026-08-18 |
| TD-006 closed: preset seed invocation = `POST /api/kb/admin/seed-presets` (INTERNAL_JOB_TOKEN, idempotent). **Ops: run once against prod after the next deploy** - until then `create_entry` cannot resolve a template CODE on the live DB | done 2026-08-18 |
| Console retrieval surface `/console/search` (search + ask, recall testing per definition 5.4) | done 2026-08-18 |
| Atlas A2 deep-parse wiring | next - request-page wire format asked on #102 before building (no guessed wire shapes) |

Batch 3 is deliberately first and deliberately narrow: every other domain writes
to or reads from these tables, and `lint:data-design` makes DDL/Prisma drift a
hard CI failure, so getting the shape wrong here is expensive to unwind later.

### Decisions that must land before batch 3 closes

`100-kb-model` section 11 carries four open items. Three do not touch the schema
(Entry edit rights, the preset ContentTemplate list, archive retention policy);
one does: **the filterable field cap** (proposed 16), which becomes a constraint.
The seven product-level items in `10-product-definition` section 11 do not block
batch 3 either, but two of them - first P-tier package selection, and the
instantiation/archive metering basis - gate the tier-to-entitlement mapping the
platform needs before it can publish karda's five DRAFT plans.

## Superseded

Earlier "Later" rows (domain schema / application surfaces / online integration)
are replaced by the batches above, now that the designs exist to plan against.

## Batch 3-8 - the product build (plan from `#18`, merged 2026-07-23)

`#18` set the batch plan and it was never carried into this tracker - the file
stopped at Batch 2 while a month of work shipped (`v0.2.0` -> `v0.8.0`).
Reconstructed here from merged PRs and the live production build, 2026-08-25.

**One premise of `#18` has since been removed.** It argued Atlas gated two of the
four largest domains and that no karda-Atlas contract existed anywhere. The
contract landed (`#67`/`#68`/`#71`/`#74`/`#81`) and `karda.ask` went live
2026-07-28 (`v0.2.3`). Atlas is no longer the long pole; **the read models are**
(see Batch 9).

| # | Scope (`#18`) | State |
|---|---------------|-------|
| 3 | Domain data model - schema doc + DDL + Prisma lockstep + column locks | **done** - 22 tables, `check-data-architecture` green as a hard gate |
| 4 | Asset layer CRUD, dual templates, both state machines | **done** - Console 库/文档管理, upload -> 分级库 -> 逐库分享 + 治理开关 (`v0.2.0`) |
| 5 | Processing pipeline | **done** - 入队即处理 + 可抽干 tick (`v0.2.0`); 5b vectorize (`#105`); provenance on every write (`#108`) |
| 6 | Retrieval | **done** - 6b vector recall/rerank (`#105`); Console retrieval surface (`#108`); `karda.ask` <-> Atlas A4 live 2026-07-28 |
| 7 | Arda content channel | **blocked** - `200-arda-channel` still v0.1, awaiting the arda line (letter `30`, sent 2026-07-22) |
| 8 | Tool surface + Console | **partial** - seven-tool surface + `write_document`/`create_entry` + Console shipped; the four-domain portal shell shipped but three domains render the demo overlay (Batch 9) |

**Shipped outside `#18`'s plan** (the plan predates them, they are not scope creep):
Runos supplier channel `#106`; positioning uplift KD-017 `#107`; grant-driven
model selection KD-018 `#111`; Aliyun OSS object store KD-019 `#114`; design
system adoption KD-020 `#118`-`#120`.

## Batch 9 - the read models (in progress)

**The finding that opens this batch:** three of the four portal domains query no
database at all. `/api/channels`, `/api/evaluation`, `/api/pipeline` (+ tasks,
rebuild) were 100% demo overlay; `/api/overview` is half live. The overlay is
honestly labelled (`demoOps: true` reaches production), but the portal shell now
renders those domains as finished product - and **the more finished the shell
looks, the more expensive the mistake of reading demo as real becomes.**

Prisma holds 22 tables and none of them is a task, a call ledger, or an
evaluation run. So the batch splits by what each domain needs:

| Domain | Needs | Cost |
|--------|-------|------|
| 验证治理 (half of 验证评测) | nothing - `document.verification_state` / `entry.verification_state` exist since the baseline DDL | **done 2026-08-25** - `kb/governance/corpus-read.ts`, 8 unit tests; read by BOTH `/api/evaluation` and the 导航栏 card so they cannot disagree |
| 加工管道 (任务与队列) | a task/queue table | **DONE end to end 2026-08-25** - writes in `kb/processing/task-ledger.ts`, aggregation in `kb/processing/task-read.ts` (19 tests), `/api/pipeline/tasks` serves live with `sources: { tasks, ops }` |
| 供给通道 | a supply ledger | **DONE end to end 2026-08-25** - `kb/tools/supply-ledger.ts` writes at the one seam BOTH channels pass through; `kb/tools/supply-read.ts` aggregates; `/api/channels` serves live traffic with `sources: { traffic, registry }` |
| 质量评测 (other half of 验证评测) | eval-set + eval-run tables, and a runner | DDL + the runner; KD-011 ruled out synthetic QA generation, so sets are authored |
| 知识资产 ops figures (引用热度 / TOP 消费方) | the same supply ledger as 供给通道 | **DONE 2026-08-25** - `readAssetHeat` over 7 days of `supply_call_asset`; `/api/overview` serves it, and a seeded library's authored ops story is overridden the moment the ledger has anything real to say about it |

**Provenance contract, set by the first one done.** A page-wide `demoOps` flag
cannot survive a domain going half-live, so `EvaluationData` now carries
`sources: { corpus, steward, evaluation }` of type `FigureSource = "live" |
"demo"`, and the page's footnote renders per group. The other three payloads
adopt the same shape when their ledgers land - **do not let a section go live
under a page-wide flag**, that is how a demo figure gets read as real.

**Sequencing.** 验证治理 first because it cost no DDL. The rest landed as ONE
schema increment (`incr/0004`, authority `30-design/240-ops-read-models.md`),
executed against a throwaway Postgres on both the fresh and the live path before
merging - see 240 section 11.

**Still open in this batch**, and each for a stated reason rather than for lack
of time:

- `/api/pipeline` (加工流水) - its figures are the STEWARD's five-stage activity
  (理解/萃取/编织/验证/入藏) and its decision queue, not pipeline tasks. Those are
  a steward ledger that does not exist; the task tables cannot answer them.
- `/api/pipeline/rebuild` (受控重建) - build-then-swap rebuild jobs have no table.
  A rebuild is not a `processing_task`; modelling it as one would misreport both.
- 质量评测 - waits on an evaluation runner (240 section 8).

None of the three is blocked on DDL we chose not to write; all three are blocked
on a subsystem that does not exist yet, and each says so in its payload's
`sources` marker rather than in a comment.

---

# Phase plan, batches 10-15 (owner direction 2026-08-25)

## The finding this plan answers

A capability-by-capability audit against the industry frame (14 capability areas,
~70 features) found the platform's problem is **not** missing capability. It is
that the capability has no operator surface.

| layer | size |
|-------|------|
| capability | 32 API routes, 26 tables, 457 tests |
| monitoring - the portal's four domains | complete; read models landed in batch 9 |
| **operating - the Console** | **3 pages, 911 lines, outside the product shell** |

**Correction 2026-08-25.** An earlier version of this section said the Console
"calls 4 endpoints" and listed publish/unpublish and document verification among
capabilities with no operator entry point. Both were WRONG - the count came from
a grep that missed template-literal URLs, and the Console does surface publish
(the sharing ladder), governance toggles, verifier config and per-document
verify. It calls eight endpoints, and covers more than the first pass credited.

What is genuinely unsurfaced anywhere - no Console page, no portal page:

| Capability | Endpoint |
|---|---|
| Folder hierarchy | `/api/kb/[id]/folders`, `[folderId]` |
| Connector bindings and revoke-cascade | `/api/kb/[id]/bindings`, `[bindingId]` |
| Document preview / download | `/api/kb/[id]/documents/[docId]/download` |
| Re-verification sweep | `/api/kb/governance/sweep` |
| Queue drain / re-enqueue | `/api/kb/processing/tick` |
| Entitlement view, usage | `/api/entitlement`, `/api/usage/flush` |
| Failed-document view + retry | `processing_task` ledger (landed batch 9) |
| Processing-template config, filterable whitelist | `PATCH /api/kb/[id]` supports it; nothing calls it |

**The thesis survives the correction, and it was never mainly about missing
buttons:** the operating surface sits OUTSIDE the product shell, and the
product's primary object has no detail view inside it. Batch 10 is therefore
mostly a move, not a build - with a short list of genuinely absent surfaces
above.

### The Console is not the place to close it (owner ruling 2026-08-25)

The first cut of this plan assumed the operating surface goes into the Console.
The owner rejected the premise: apart from system configuration, this work
belongs in the product's own shell - uploading a document and reading one are
the primary act of a knowledge platform, not back-office administration.

Three findings confirm it, and the third is worse than the objection:

1. **The Console is a SECOND shell.** Its own header, and a hardcoded
   `#fafafa` background that does not follow the design system's theme at all -
   it predates the portal shell rather than living inside it.
2. **None of its three pages is configuration.** Library list + create, library
   detail + upload + sharing/governance toggles, and the 检验台 are all mainline
   work.
3. **An asset card on the 知识资产 page cannot be opened.** The page's only
   outbound links are 检验台 and 新建资产, both jumping to the Console. The
   product ruled 资产为核、首页即知识资产 - and then the asset has no detail view
   inside the product. The portal header's 设置 icon routing to `/console` is
   the same confusion admitting itself.

What is genuinely configuration barely exists in the app: OIDC and runtime
parameters are injected from the environment, the role/permission catalog is
seeded by db-init, and integration status is already its own `/status` page. The
workspace-level policy that remains (verification floor, default verifier,
connector credentials once KD-106 rules, usage and entitlement) is a SETTINGS
AREA inside the portal, not a parallel shell.

**So the Console is retired, not extended.** Batch 10 opens with the IA merge;
every batch below builds inside the portal shell.

| Console today | lands as |
|---|---|
| `/console` - library list + create | the 知识资产 page, which already lists assets: add create, and make the cards openable |
| `/console/[kbId]` - documents, upload, sharing, governance | `(portal)/assets/[kbId]` - the asset's own workspace, the product's primary object finally having a detail view |
| `/console/search` - 检验台 | `(portal)/bench` - it is already in the portal header's launcher |
| (nothing) | `(portal)/settings` - the workspace policy that is genuinely configuration; the header's 设置 icon points here instead of at `/console` |

This is an information-architecture merge, not a page port: the second header
and the hardcoded ground go away, and 911 lines get rehomed onto the shell that
already has the vocabulary, spacing, typography and theme handling
(`30-design/130-portal-shell.md`).

## Ordering principle

**Exploit before extend.** Every unsurfaced capability is sunk cost earning
nothing, and surfacing it costs no new schema and carries no integration risk.
So the UI batches come first even though the register names two deeper gaps (the
knowledge-asset model, and the missing evaluation runner) - with one exception,
noted as the parallel track below, because one of those gaps has a downstream
line already waiting on it.

A batch closes a **workflow loop for one role**, not a set of controls. A batch
that ships six buttons nobody can complete a job with has shipped nothing.

## Batch 10 - the knowledge owner can make a library correct

The primary role, and today its loop is broken at the operator layer: an owner
can create a library and upload into it, then cannot configure how it is
processed, cannot see why a document failed, cannot verify anything, and cannot
publish it - and reaches even that much only by leaving the product shell.

**Opens with the IA merge above.** The asset detail view is the batch's spine:
everything else in this table hangs off it, and it is also what makes an asset
card on the homepage finally clickable.

| Item | Backing capability | State |
|------|-------------------|-------|
| Library settings surface: processing-template picker, filterable whitelist (KD-001 cap 16), verification policy (default verifier / interval), sharing ladder | `knowledge_base` config columns, `presets.ts`, `metadata.ts` | **done 2026-08-25** |
| Failed-document view + retry / re-enqueue | `processing_task.failure_class`, `POST .../documents/[docId]/reprocess` | **done 2026-08-25** |
| Publish / unpublish | `/api/kb/[id]/publish`, `ownership.canPublish` | **done 2026-08-25** |
| Verify a document | `/api/kb/[id]/documents/[docId]/verify` | **done 2026-08-25** |
| Folder create / rename / delete | `/api/kb/[id]/folders`, `PATCH .../folders/[folderId]` | **done 2026-08-25** |
| Document preview - read the thing in place | `GET .../download?inline=1`, object store | **done 2026-08-25** |
| Retire the Console shell: rehome its three pages, drop `ConsoleHeader` and its hardcoded ground, repoint every `/console` link | - | **done 2026-08-25** |

**Landed so far (the IA merge):** `/console` -> `(portal)/assets/new`,
`/console/[kbId]` -> `(portal)/assets/[kbId]`, `/console/search` ->
`(portal)/bench`; `_lib` (api / format / ui) moved to `app/_lib` since the portal
already depended on it; `ConsoleHeader`, `console/layout.tsx` and `styles.page`
deleted - the last of those set a 920px width, its own padding and its own text
colour, and the pages using it were rendering a `<main>` INSIDE the shell's
`<main>`. Asset cards on the homepage are now links, which is the point of the
whole batch. ~90 strings localised: the Console was English-first and the product
is Chinese-first, so the merge would otherwise have shipped an English detail
view into the main product.

**Landed (the operating surface):** the asset detail view is now two tabs -
documents and settings - both built on DS. Documents: upload into a folder,
folder filter chips with counts, a pinned failure group carrying each failure
reason, in-place preview, verify, re-process, delete. Settings: sharing ladder,
processing-template picker, the filterable whitelist with its real budget,
verification policy, and the folder catalogue.

**Acceptance: MET, walked end to end 2026-08-25** against a throwaway Postgres
with the DDL baseline applied - create library, set template, upload, read in
place, see the failure and its reason, re-process, rename a folder, declare a
filterable field, publish to the workspace. Every step through the product shell,
no API client.

**"No new backend" was WRONG** (that line came from the same shallow read as the
Console-endpoint miscount corrected in #127). Four of the six items had no
reachable endpoint, so batch 10 added them - all thin, all over existing schema:

- `POST /api/kb/[id]/documents/[docId]/reprocess` - retry needed a route of its
  own. `/api/kb/processing/tick` is gated by `INTERNAL_JOB_TOKEN`, a machine
  credential, and it drains the WHOLE queue; neither fits a person clicking retry
  on one document. The transition is the state machine's (`failed -> processing`
  was already legal) and the re-run carries a new generation so it does not dedup
  against the task that just failed.
- `PATCH /api/kb/[id]/folders/[folderId]` - create and delete existed, rename did
  not. `folderNameTaken` already took an unused `exceptId` for exactly this.
- `GET/PUT /api/kb/[id]/metadata-fields` - `kb_metadata_field` had no API at all,
  so `validateMetadataFields` and the cap it enforces were unreachable. PUT
  replaces the whole set: the cap and duplicate rules are set properties, and
  `98_column_locks` revokes UPDATE on that table, so delete+insert is the only
  legal write anyway.
- `GET /api/kb/processing-templates` - the picker needs DB ids, since
  `processing_template_id` is an FK; the `PROCESSING_PRESETS` constants alone
  have nothing to PATCH with.

**No new schema.** All four are routes over tables the baseline already has.

**Two defects the walk-through caught, both invisible to type-check and tests:**

- Inline `text/plain` with no charset renders as mojibake - the browser falls
  back to the platform codepage, so a Chinese document previewed as garbage while
  the stored bytes were fine. `inlineContentType()` now states UTF-8 for text/*
  where the uploader declared none.
- DS `DialogTitle` ships `leading-none`, which resolves to `line-height: 0` under
  DS tokens (Tailwind v4 falls back to `--spacing-*`; DS registers
  `--spacing-none: 0px`). Every dialog title in every consumer is zero-height.
  Worked around locally with `leading-[1]`; **filed as TD-013 for DS.**

## Batch 11 - governance becomes operable

验证评测 is a dashboard today. The state machine, the sweep and the corpus read
model all exist; what is missing is the ability to *act* on what they show.

| Item | Backing capability | State |
|------|-------------------|-------|
| Re-verification work queue - the stale set, worked through, not counted | `queue-read.ts`, `GET /api/kb/governance/queue` | **done 2026-08-25** |
| Below-floor asset -> that library's pending-verification list | `corpus-read.belowFloor` now publishes `id` | **done 2026-08-25** |
| Trigger the sweep, and show what it changed | `POST /api/kb/governance/sweep` (session path added) | **done 2026-08-25** |
| Verification history on a document | `record.ts` over `verifier` / `verified_at` / `expires_at` | **done, but see "history" below** |

**Explicitly NOT in this batch:** the steward's pre-verification queue. The dock
renders it, but there is no steward ledger behind it - building the UI first
would make a demo figure look actionable, which is the exact failure mode the
`sources` markers exist to prevent.

**Acceptance: MET, walked end to end 2026-08-25** against a throwaway Postgres.
Three libraries (two governed, one with governance off), twelve documents seeded
across verified / lapsed / stale / unverified. Ran the sweep (1 item lapsed and
appeared at the top of the queue), worked the queue to empty, and watched
workspace coverage go **33% -> 67%** on the page and in the nav card. The number
moved, which is the whole criterion.

**What "verification history" actually is.** The plan said those three columns
back a history. They do not: each verify OVERWRITES them, so they hold exactly
one verification - the latest. Shipping a panel labelled 验证历史 over a single
row would be the same failure this batch's own plan warns about for the steward
queue. What the columns honestly support is the CURRENT RECORD with its clock
made legible - "5 天后到期" in warning tone, "已过期 30 天，待复验" - which is the
part an operator acts on. `record.ts` does that, and its name says what it is.
**Open: a real history needs an append-only `verification_event` ledger** (who /
when / from-state / to-state / by sweep-or-human). It is also what
`governance.audit` in the enterprise tier will need, and what would let the
sweep's staling be attributable at all. Owner call whether that is its own batch
or folds into 14.

**Two defects the walk-through found, both silent:**

- `KbService.update`'s runtime whitelist omitted `defaultVerifier` and
  `defaultVerifyIntervalDays`. The PATCH route read them, the service dropped
  them, and the UI reported success - so **the verification policy has never been
  savable**, from the moment that whitelist was written. With no interval nothing
  can ever expire, so the sweep could never do anything and the queue could never
  fill: batch 11's entire premise was resting on a write that silently did not
  happen. A test now pins every allowed key round-tripping.
- The 低于覆盖基线 list included libraries with governance OFF. Nothing in them
  can be verified, so the worst-covered row led to an empty queue - a dead end
  dressed as work, in the exact list this batch was making clickable. They are
  excluded from the LIST now but still count toward the coverage FIGURE.

**The coverage denominator - SETTLED (KD-208, owner 2026-08-25).** A library
with governance off keeps its content in the denominator. Coverage therefore
cannot reach 100% while any such library holds documents, and **that is the true
picture, not a defect**: those documents genuinely have not been verified. The
ruling is explicitly not to move the goalposts so the number looks better.
Consequence worth carrying forward: 覆盖率 100% must never be presented as a
target or a scorecard item - "everything that should be verified has been" is
answered by an EMPTY QUEUE, not by a percentage.

**Also landed:** `POST /api/kb/:id/entries/:entryId/verify`. The document verify
route has existed since Track 12; its twin did not, and ENTRIES ARE WHAT AGENTS
WRITE (`kb.create_entry` on the MCP/tool channel). They land unverified and count
in the coverage denominator, so without this route an agent-written entry could
drag coverage down with no way for a human to clear it - the governance ladder
that is supposed to make agent writes safe had no rung at the top.

## Batch 12 - external knowledge intake has a face

The connector framework, binding lifecycle and revoke-cascade are complete and
have zero UI. The framework carries nothing connector-specific, so whichever source lands
first is configuration rather than engineering.

**Note on coupling:** this batch is about the connector FRAMEWORK's face, not
about any one source. arda is one `connector_code` among several and is not a
dependency (KD-104); the batch ships and is useful with whatever sources exist,
including none.

| Item | Backing capability | State |
|------|-------------------|-------|
| Binding management: create, mode (backfill / incremental), pause, revoke | `BindingPanel.tsx` over the existing routes | **done 2026-08-25** |
| Revoke confirmation that states the cascade in advance | `revoke-preview.ts`, `GET .../revoke-preview` | **done 2026-08-25** |
| Sync state, cursor, last-synced, per-binding failure surface | binding row renders state / mode / cursor / last-synced | **done 2026-08-25** |

**Acceptance: MET, walked end to end 2026-08-25** against a throwaway Postgres.
Bound `arda / ops-manuals-2026` through the UI, drove a real five-document
backfill through `POST /api/connectors/ingest`, verified three of them, opened
the revoke confirmation - which stated **5 documents leaving recall, 3 of them
verified, and that the source can never be re-bound** - confirmed, and the
cascade reported the same 5. Pause and resume round-trip. Re-binding the revoked
source is refused with `binding_exists`, exactly as the dialog promised.

**The severe consequence was invisible, and it is not the document count.**
`uidx_binding_kb_connector_source` is UNIQUE over
(kb_id, connector_code, external_source_id) with **no state predicate**, and
`findBySource` matches revoked rows - so once a source is revoked from a library
it can NEVER be bound to that library again. Revoke is not "unsubscribe now,
resubscribe later"; it is permanent for that pair. Nothing in the API says so,
and an owner who learns it after clicking has learned it too late. The
confirmation now states it as plainly as the count, revoked bindings stay listed
(hiding them would make the constraint look arbitrary when it bites), and
`binding_exists` gets wording that names this cause rather than the generic 409.

**No confirm button until the cost is known.** If the preview read fails the
dialog says so and offers no way through - a confirmation over an unknown
consequence is not a confirmation.

**Also landed:** `GET /api/connectors`, the catalogue projection. The bind form
cannot offer a choice it has no way to enumerate, and the projection publishes
each connector's **degradations and I4 status**, not just its name - section 4
requires the trade-offs be explicitly accepted, which can only happen if the
owner sees them before binding.

**Coverage note.** The registry holds exactly one connector, and it is the
strongest possible declaration (notify/source/ref/list/tombstone), so the
degradation and I4-gap rendering paths have no live exercise. Pinned by unit
tests over the projection instead - including the weakest possible capability
set, which is the case that must never render as a clean bind.

## Batch 13 - the consumer-facing surface

For the other user: the agent developer deciding whether karda is worth calling.

| Item | Backing capability | State |
|------|-------------------|-------|
| 检验台 upgrade: verification_filter, library selection, citation expansion, degraded/partial disclosure | rebuilt on DS over the retrieval chain | **done 2026-08-25** |
| Self-describing tool surface page | `/tools` over `GET /api/tools/catalog` | **done 2026-08-25** |
| 供给通道 drill-down by consumer; abnormal-channel diagnosis | `consumer-read.ts`, `GET /api/channels/consumers` | **done 2026-08-25** |

**Acceptance: MET, walked end to end 2026-08-25** against a throwaway Postgres.
工具面 answers the cost question (8 tools grouped by metering, both channels with
endpoints and auth); 检验台 answers the quality question by running the same query
at two quality tiers over a corpus holding a VERIFIED current figure and an
UNVERIFIED superseded one - the default tier returns both (with the superseded
one ranked FIRST), 仅已验证 returns only the current one. That contrast is the
whole product argument, and it was previously unshowable.

**THE BIGGEST FINDING IS NOT A UI GAP.** `bm25.tokenize` matched `[a-z0-9]+`,
so it discarded every CJK character. In a Chinese-first product that is not
"weaker Chinese ranking" - a Chinese query produced ZERO tokens and therefore
zero lexical hits against Chinese content, on the ONLY recaller currently live
(vector recall waits on Atlas A1). Karda's entire working retrieval path was
blind to Chinese, and the 检验台 walk-through is what surfaced it.

Fixed with CJK **overlapping character bigrams** (Lucene's CJK-analyzer
approach): 单架次时长 indexes as 单架/架次/次时/时长, so a query for 单架次 matches on
单架+架次 with no segmentation dictionary. Chosen over word segmentation
deliberately: a dictionary is a dependency, needs maintenance, and gets domain
terms wrong in exactly the technical corpora karda is for. Bigrams over-generate
slightly and BM25's IDF already discounts the common pairs.
**No reindex is needed** - bm25Rank ranks from stored text at query time; there
is no persisted inverted index to rebuild.

**A published contract was also being violated.** `karda.ask` lists
`verification_filter` among its inputs, the MCP channel passes it, and
`ask-tool` never read it - `runAsk` called `runSearch` with no params at all, so
every ask silently fell back to the default tier. An agent asking for
`verified_only` got untracked content in its CITATIONS - content it had
explicitly excluded, cited back at it as grounding. In a cited-answer product
that is a broken promise, not a missing feature. Threaded through, and the
coercion helpers (which existed as two identical copies, with ask-tool having
none) are now one shared `retrieval/params.ts`.

**Nav.** 检验台 and 工具面 existed only as links from other pages, so the one
audience they are built for could not find them; both are now sub-views under
供给通道, and 待复验队列 under 验证评测. `activeNavKey` had to learn that a sub-view
may sit outside its domain's href prefix (`/tools` is not under `/channels`) -
without that the nav showed no active domain on exactly those pages.

**Diagnosis ranks by blast radius, not by rate.** A consumer with 4 calls all
failing is 100% broken and almost always irrelevant; 400 calls with 48 failing is
the incident. Sorting by rate puts the noise on top, which is how an operator
learns to ignore the list.

## Batch 14 - the evaluation runner (the one systemic hole)

Not a UI batch. The register named this the only systemic capability hole: the
retrieval quality is the product's stated foundation, and **nothing can answer
whether a change made it better or worse**. Recall hit rate, citation precision
and grounded-answer rate are all demo figures today.

Builds the four tables designed and deliberately deferred in
`240-ops-read-models` section 8, plus the runner and the authoring UI. KD-011
already ruled out synthetic QA generation, so eval sets are authored.

**Why here and not earlier:** an evaluation runner needs a corpus somebody is
actually operating, and batches 10-12 are what produce one. Running it against a
seeded demo corpus would measure the seed.

**Acceptance: MET, walked end to end 2026-08-25** against a throwaway Postgres.
Authored a two-question set through the UI (evidence PICKED from real documents,
not typed), ran it as `bm25-cjk-bigram` -> recall **100%**, then made a real
chunking change that lost content in one document and re-ran as
`chunk-recut-v2` -> recall **50.0%, -50.0 pp**, a **回退** badge in the history,
and the per-question view naming the exact question whose evidence disappeared.
验证评测's `sources.evaluation` flipped from `demo` to `live`.

**The design decision that carries this batch: NOT MEASURED IS NEVER ZERO.**
This host has no Atlas A4, so citation precision and grounded-answer rate came
back NULL and rendered as em dashes with a banner saying so. A 0% there would
read as a quality collapse when the truth is that generation is switched off -
an infrastructure gap filed as a regression. The same rule runs through the
comparison: a measured run against an unmeasured one is `unknown`, not `flat`
and not a delta of zero, and `hasRegression` never fires on an unknown.

**Schema landed as ONE increment across four files**, per 240 section 9:
baseline + `incr/0005_eval_runner.sql` + `98_column_locks` (guarded) + four
Prisma models, with the lockstep guardrail green at 30 tables. Both DDL paths
were run in throwaway containers before any code was written against them -
fresh and live end **column-for-column identical** (42 columns), 0005 re-runs
clean (9 skipping).

**The locks make a run EVIDENCE rather than a record.** Verified as `karda_svc`:
renaming a set works, repointing its workspace is denied; completing a run and
writing its metrics works, editing its `baseline_label` afterwards is denied;
rewriting a result is denied; deleting a whole run cascades and is allowed,
because an eval run is an experiment artifact rather than a record that a
service call happened.

**Other rules worth carrying forward:** expected evidence is authored at
DOCUMENT level, never chunk level - a chunk id is reborn on every rebuild, so a
set pinned to chunks would break on exactly the change it exists to measure.
Precision is micro-averaged. A question asserting no evidence is skipped and
reported, not counted as a miss. Questions run sequentially, because a fan-out
would measure contention as much as quality.

## Batch 15 - knowledge asset model v2

Fact / Claim / Entity / Event / Evidence as first-class objects; assertion-level
provenance; the Knowledge API widening (retrieve / get_context / get_evidence /
find_entity / browse). This is the largest design-implementation gap in the
register: the positioning was raised to "Agent 共享知识基础设施" (KD-017) and the
model behind it has not moved.

### 设计已落地 2026-08-26

`docs/30-design/140-assertion-model.md` v0.1 。这条并行线计划与批次 10-13
同时跑,实际未开始;批次 14 之后补上。

**两个岁口已由 owner 拍板(2026-08-26)**:

1. 断言是**新建对象**与 Document / Entry 并列,不是 Entry 的扩展。
   理由:Evidence 必须指向**跨度**,而 Entry 没有跨度概念;且抽取物与手写条目
   在可编辑性、量级、真值归属三点上不同。
2. 本轮**只做溯源层**,断言不作为检索单元。yucer 的依赖是溯源不是检索;
   而检索是目前唯一跑通且被评测集覆盖的链路。“断言成为检索单元”登记为下一步。

§11 第 1、3 条已拍板(owner 2026-08-26):断言**可参考、不继承**文档的 verified
(KD-209,工程后果是**不建 `source_verified` 列**——副本会过期);confidence
**人确认前参与排序、确认后不参与**(KD-210)。两条都入了 `20-specs/20-decisions.md`。

§11 第 2 条已拍板(owner 2026-08-26):**KD-211 抽取是独立一趟,不作管线第六档**。

**尚待拍板(§11 第 4、5 条)**:KD-206 是否穿透副本、断言能否跨库。
其中第 4 条是登记册里 KD-206 的未答子问题在断言层的同形。

### 实现进度

| # | 内容 | 状态 |
|---|---|---|
| `#144` | 设计稿 v0.1 | 已合 |
| `#145` | `incr/0006_*`:assertion / span / evidence / entity / assertion_mention 五表 | 已合 |
| `#146` | 抽取缝 `prepare()` + 七条准入拒因;并开 `vxture-atlas#39` 申请 `karda.extract` 授权 | 已合 |
| `#147` | `storeExtraction()` 一次抽取一个事务;裁决落位;失依据扫描 | 已合 |
| `#148` | 登记 `vxture-atlas#39` | 已合 |
| `#149` | `incr/0007_*`:chunk 记住 `start_offset` / `end_offset`——引用与断言之间的桥 | 已合 |
| `#150` | `karda.get_evidence`——断言层第一个对外产出,工具面九件 | 已合 |
| `#152` | `karda.find_entity`——工具面十件,第一件读知识图而非检索机制;并建 `260-external-interfaces` 对外接口登记册 | 已合 |
| `#153` | `karda.get_context`——工具面十一件;**并修一个部署级缺陷**:`active_chunk_version` 的列授权只在 `incr/0001` 里,没镜进 `98`,新初始化的环境加工管道无法提交 | 已合 |
| `#154` | 抽取调用:Atlas 客户端 + 单文档编排。**不等授权**(owner 2026-08-26)——未授权返 `404 TASK_PROFILE_NOT_ROUTABLE`,映射到既有的驻留路径,建好并驻留而不是缺席 | 已合 |
| `#155` | DS 升 9.0.7 | 已合 |
| `#156` | **KD-211 落地**:`incr/0008` 任务种类 + 抽取 pass + 独立 tick;`failure_class` 分出 `unavailable`,驻留不再被谎报成「配额」 | 已合 |
| `#158` | CI 三处真实浪费:codeql 占一半分钟数、secret-scan 每个提交扫两遍、纯文档 PR 跑全套 | 已合 |
| `#159` | 对端需求登记册(`260` §11)+ 「待对端必须带 issue 号」机器检查 | 已合 |
| `#160` | `karda.browse`——工具面十二件,Knowledge API 扩面收口 | 已合 |
| `#161` | 消费 Atlas 契约制品,把「靠人抄码表」这条路关掉 | 已合 |
| `#162` | 抽取把 workspace id 当 tenant id 发——对类型不可见、对离线运行也不可见 | 已合 |
| `#163` / `#164` | 改发 `endpointCode` 走产品轴;全仓清掉 legacy 租户轴并加硬门 | 已合 |
| `#165` | 四个端点授权的操作单,交付运营侧(`vxture-platform#56`) | 已合 |
| `#166` | `100-kb-model` §2.1 对象总图收口;并修一个回归:「能力未开通」计数从看板上消失 | 已合 |
| `#167` | 落槌 KD-212(回收穿透副本)、KD-213(断言不跨库),设计稿 §11 五条结清 | 已合 |
| `#169` | **接上 §7 的写侧回收**:`sweepUngrounded` 建好测过却**零调用者**,现接入治理扫描端点;作用域「全部」改为必须明写 | 已合 |
| `#170` | 收尾审计:把批次 15 全部导出过一遍查同类缺口,剩三个「已建未接」并登记(`140` §11.3) | 已合 |
| `#171` | 技术债登记册审计——三条描述的是「还没建」,而东西早已建好;并加状态/索引硬门 | 已合 |
| `#172` | U 级库属主转移的特权路径,结清 TD-005,列锁一点没放宽 | 已合 |
| `#173` | `150-page-architecture`:外壳的规则齐了,页面的规则一条没有 | 已合 |
| `#174` | KD-215 域卡片搬去首页、导航栏收成标准菜单;并按 150 对齐页面 | 已合 |
| `#175` | **未授权的四档化**:「用不了」分四档带原因码,界面说清缺什么、谁在哪补 | 已合 |
| `#176` | 每份卡住的文档自己说卡在哪;并给目录加 markdown 硬门 | 已合 |
| `#177` | 四个 Action 版本一次升齐,dependabot 分组 | 已合 |
| `#178` | baseline 的独立索引一律带列守卫 —— **生产 db-init 死在这里,卡住了 v0.9.0** | 已合 |
| `v0.9.0` | **批次 10–15 全量上线**(2026-08-28)。db-init 补齐 incr/0004–0008,35/35 表断言通过 | 已发布 |
| `#179` | 首页:卡片三区与四种形式、hero、Karda Super Agent 定名(KD-216) | 已合 |
| `#184`–`#188` | 库详情页三趟:五线状态条、设置独立成页(KD-217)、来源模式(KD-218)、文档清单 DS 表化(KD-219/220/221) | 已合 |
| `#189` | **知识确认台(KD-222)——抽取流闭环**。查出流在中途是断的:草稿落库后没有任何生产路径晋升到 `indexed`,agent 三件读工具永远读到空。`/assets/[kbId]/knowledge`:确认收录(= 收录 + 验证一个动作)、剔除、按 subject 跨批次的冲突裁决(`recordConflictOutcome` 就此接线,`140` §11.3 账目更新至 §11.5) | 已合 |
| `#190` | `/assets/new` 定为纯新建流程(KD-223),建库时声明来源模式 | 已合 |
| `#191` | 待复验队列 DS 表化;`/pipeline/tasks` 判为看板不收(判据入 150 §3.6) | 已合 |
| `#192` | 卡尔达数字接真实口径(workspace-read,三个面同一读模型);**设置页整页重设计**(KD-224:左导航即概要) | 已合 |
| `#193` | 供给与加工数字全面转真(页级开关:有过真流量才转真,demoOps 随之翻转) | 已合 |
| `#194` | TD-014 关闭:cookie 承载服务端 locale,16 页标题跟随语言,<html lang> 首字节即正确 | 已合 |
| `#195` | **TD-010 关闭**:db-init 顺序改为 baseline -> 97 -> incr/* -> 98。v0.10.0 首次 db-init 死在 98 授权 source_mode(同类第三次);一次性 Postgres 18 重演生产轨迹证明修复 | 已合 |
| `v0.10.0` | **生产发布(2026-08-30)**:五条业务流全部可操作(知识确认台闭环、纯新建流程、来源模式、三张清单 DS 化、设置页重设计、三层数字同源真值)。db-init 先行(incr/0009 + 授权修复,35/35 表断言),部署 verify OK,公网健康端点报 v0.10.0/27e10d95 | 已发布 |
| `#197` `#198` | 健康面补齐 025 全契约(uptimeSec + /api/ready,db=fail/redis=degraded/atlas 不探);导航栏换 DS 标准件(KD-225:双行 + 悬停/激活显隐,TD-016 + vxture-design#47) | 已合 |
| `v0.10.1` | **生产发布(2026-08-30)**:DS 标准导航 + 健康全契约 + db-init 顺序修复(TD-010 关)。无 schema 变更,单门直达;公网验证 /api/health 带 uptimeSec、/api/ready 报 ready + checks 全 ok | 已发布 |
| `#200` `#201` | 产品前门(vxtpl 移植:middleware 无 cookie 即送 /gate,/api/access 单次裁决杀双读竞态)+ 登录验证收口:SignInGate 改送前门(replace 不 assign,八处调用点收编)、/auth/login 成唯一登录动词(dev-login 移交)、/api/access 认得 dev 会话(无会话 anonymous,blanket open 只留纯离线态)、dev compose 补 MOCK_TIER(门与页面同宽) | 已合 |
| `v0.10.2` | **生产发布(2026-08-31)**:前门 + 登录收口一起上。无 schema 变更,无新生产 env;公网验证:匿名 /assets 307 到 /gate?from=/assets,/api/access 报 anonymous,/auth/login 307 到 accounts.vxture.com 真授权端点,/api/health 报 v0.10.2/008428ea,/api/ready 全 ok | 已发布 |
| `#203` `#204` | **工作区几何归 DS ShellViewport(KD-226)**:外包裹层(24/32 浮卡刻度,owner 2026-08-25)随手搓形制退役,三块贴缘各自内供留白——侧栏 Frame 归 Viewport 槽位、内容区 ShellPageContainer(流体 page-inset + 封顶 wide-2xl)、智枢换 ShellDock;逐像素实测 256+892+420=1568 零缝隙,1440 展开重回资产卡三列。随后顶栏撤下导航收放图标(DS 导航自带收放,同一状态不摆两个开关) | 已合 |
| `v0.10.3` | **生产发布(2026-08-31)**:shell 几何标准化一起上。无 schema 变更,无新生产 env;公网验证 /api/health 报 v0.10.3/2f7b142a,/api/ready 全 ok,前门 307 如常 | 已发布 |

**新的我方待办(对端已交付)**:`vxture-atlas#21` 要的契约制品**已在生产跑了三个版本**——`GET /.well-known/vxture-contract` 带 `errorCodes`(v0.5.0)与 `requests`(v0.6.0),用我方现有 S2S 令牌就能拉。改为消费这份制品,不再人工抄码表(`#100` 那次 `QUOTA_EXHAUSTED` / `QUOTA_EXCEEDED` 就是人工抄的产物)。**先不要钉指纹**:对端有 PR 待合,合后从 `c1-e132a38fae1a` 移到 `c1-d2ecccf5b20d`。

**已消费(2026-08-27)**:契约制品落地为 `kb/atlas/contract.snapshot.json` + `kb/atlas/codes.ts`(词表是对端的、策略是我方的),并加 `check-atlas-contract.mjs` 硬门——**把 `#100` 的原缺陷放回去当场报红**。指纹只作溯源、不钉、不与生产比对(CI 到不了 tailnet,而悄悄跑不了的检查比没有更糟)。

**次序更正(owner 2026-08-28)。** 此前工作计划把「Atlas 端点授权」写成阻塞项,而
**授权是平台在管理面对一个已注册产品做的页面操作**——次序只能是 发布上线 → 平台注册
与工作区开通 → 授端点。把它当成开发或上线的前提,等于要求平台给一个还没上线的东西
授权,是一个闭不上的环。它阻塞的只是**运行时的检索结果**,不阻塞任何一步开发或发布。

由此定下的纪律:**产品必须在未授权状态下正常构建、发布、运行**,把缺的那一格具体地
说出来。落地为 `kb/processing/unavailable.ts` 的四档原因(依据是**修复人不同**:运维
没配 Atlas / 平台没开通工作区 / 平台管理面没授端点 / 库的模型锁指向 Atlas 没有的模型),
以及首页按档渲染「缺什么 + 谁在哪补」。详见 `60-operations/40-run-atlas-endpoint-grants` §0。

**批次 15 的代码面已经收口**:断言模型 v2(五表)、抽取缝与存储、抽取调用与独立一趟、Knowledge API 扩面十二件工具,全部合入并各自过真库探针。

**§11 五条全部结清**(owner 2026-08-27 落槌最后两条):

- **KD-212 回收穿透副本**——实例与快照都要跟着回收。与 KD-204 不冲突:**KD-204 管时间**
  (没人来删就不因时间流逝而自动清),**KD-212 管请求**(有请求就必须清)。两条措辞相触
  是因为都用了「清除」却没写触发条件。
  **工程后果:血缘列 `knowledge_base.origin_kb_id` 已在库里,但应用侧一处都没读过**——
  结构就绪,缺的是一次血缘感知的回收。已登记 **TD-015**,并在设计稿里写明:**在它落地
  之前,回收对副本是不生效的**。「已裁定穿透」与「已实现穿透」之间的差别,恰好是客户
  会问到的那个差别。
- **KD-213 断言不跨库**——`kb_id` 非空,跨库共享走发布。理由不是省事:一条断言若同属
  两库就**同时受两套治理策略管辖**,而两套策略可以要求相反的事。`incr/0006_*` 已是这个
  形状,**无需改结构**。

**运行仍等 `vxture-platform#55`** 的产品轴端点授权(操作单 `60-operations/40-*`)——没有 `embedding/default`,加工管线提交不了,**一份文档都进不了可检索状态**。抽取真正产出断言仍等 `vxture-platform#55`,
但在那之前每次调用只是驻留,不写库、不计费。

每一次 DDL 变更都过真库并跑探针。**每一轮探针都至少抓到一个 type-check、单测、
build 三关全放过的缺陷**——这不是巧合,是这三关结构上看不见存储层行为。

### Parallel track, starting now - not batch-ordered

Assertion-level provenance has a **downstream line already waiting**: yucer made
"据谁所说、何时、哪一版" a hard condition for external knowledge entering their
judgment path (`#103` Q14). Row-level provenance is complete and they can build
against it, but the assertion level is what they eventually need.

So the DESIGN of batch 15 runs in parallel with batches 10-13 rather than
queueing behind them - the design round trip is long, the UI batches do not
compete with it for thinking time, and leaving it until batch 15 starts means
the clock does not start for months. Implementation still lands in order.

## Outside the phases: what is blocked on other lines

None of these is scheduled, because none is ours to schedule. Each is ready and
self-verified on our side.

**Owner correction 2026-08-25: two of these were never blockers, and calling
them that was a coupling error.**

**Arda is not a dependency.** karda is a self-contained platform. `KD-104` already
ratified it - arda is ONE connector reached through the `220-connector-framework`
(an implementation-layer dependency), not a structural one, and karda closes its
own loop. The framework carries nothing connector-specific, so a different source
- or no source at all, with upload and the agent write path alone - is a complete
product. The Arda channel is now tracked as **one connector among several**, not
as a blocked requirement, and the capability register's "必须" on it was wrong.

**PDF rasterisation: not built, extension point kept (owner 2026-08-25).** Deep
parsing stays permanent-fail-for-now for MVP. That was already KD-101's ruling
("质量增强项，不是启动门"), so the Atlas A2 questions stop being a blocker and
become a roadmap item - the answer changes what we build later, not whether we
ship.

| Item | Waiting on | Since | Blocks MVP? |
|---|---|---|---|
| **Atlas 端点授权(一条,产品轴)** | **轴已更正(`vxture-atlas#47` 判定 2026-08-26)**:原先追的两条 `taskProfile` 授权走的是**租户轴 `model_grants`**——Atlas 自己标记为 legacy 且有倒计时指标等着删;karda 是**产品**不是租户,应走**产品轴** `product_endpoint_grants` 的 `endpointCode`。`atlas#4` / `#39` 已 CLOSED,由 **`vxture-platform#55`** 接管:给产品 `karda` 授四个端点(`chat/default` / `embedding/default` / `rerank/default` / `chat/extract`),**不需要租户 uuid**,也不再是「每个客户 org 一遍」。karda 侧改动一处,已交付。详见 `260` §11.1 | 2026-08-26 | embed 未授权则**加工管线提交不了,一份文档都检索不到**;其余同前 |
| Runos capability registration | runos line - `runos#156`; until then the channel can receive but is never sent to | 2026-08-18 | the Runos channel only; the direct S2S channel is unaffected |
| Five plan tiers, and therefore all of C2 | **owner ruled 2026-08-25 (KD-207)**; now with the platform line - `vxture/vxture-platform#371` | 2026-08-25 | **yes - the whole commercial surface**, but no longer ours |
| Arda content channel | arda line - 5 questions | 2026-07-22 | **no** - one connector, not a dependency |
| Deep parsing (Atlas A2) | **nobody - the four request-side questions were never filed on the atlas repo** (found 2026-08-26 while consolidating the asks into `260` §11; `#102` is atlas telling US the RESPONSE shape changed, not our question). Status is 未实现, not 待对端 | 2026-08-18 | **no** - scanned/complex layouts stay permanent-fail for MVP |

Only one of these blocks the product. It **was** ours; as of 2026-08-25 it is
not: owner ruled KD-207, the matrix landed in `entitlement/capability.ts` with
tests pinning the rulings, and `vxture/vxture-platform#371` carries the publish
request. C2 still resolves every workspace as unsubscribed until the platform
publishes - but nothing on the karda side is now waiting on itself.

---

## Decision track (owner)

| ID | State |
|----|-------|
| KD-201 首个 P 级知识包选型 | open |
| KD-202 private 库离职后保留期 | **ruled 2026-08-25 - 90 天** (see `20-specs/20-decisions.md` §1.1); unblocked yucer `#103` |
| KD-203 实例化/归档计量口径 | open - still blocks the platform publishing the five DRAFT plans, so C2 resolves every workspace as unsubscribed |
| KD-204 archived 保留策略 | open - now touches KD-206 (does 全域回收 reach archived snapshots?) |
| KD-205 图谱实例归属 | open, v2 |
| KD-206 客户删除请求波及已发布内容 | **ruled 2026-08-25 - 全域回收** (newly registered the same day); design landing still owed in `100-kb-model`'s content state machine |

## P9.12/P9.13 acceptance update - 2026-11-23

Arda logout revoked idle Karda: it moved to the login gate without a reload;
its protected task API then returned unauthenticated. This is observed
Arda-to-Karda propagation, not independent backchannel HTTP capture or proof
of role/workspace/account-change events. Prior P9.9 workforce isolation is
separate. Original download passes:355 bytes and SHA256 matches upload.
Owner restored both logins; Atlas embedding remains upstream_account_refused.
Index/retrieval/grounded answers, AI/search/ask C3 receipts/dedup and identity
context notifications remain open. Current details override historical pending
logout/hash wording above; see the authoritative batch tracker P9.12/P9.13.
No release, platform source/configuration, credentials or server variables changed.


## Default member entry follow-up - 2026-11-23

Owner requires baseline use for new members without manual product role setup.
Karda already admits using live platform product assignment and subscription,
without requiring governance roles. Preserve raw roles and the existing member
shell fallback; do not manufacture workspace role claims or elevate management.
Regression now covers roleless assigned-member admission, no management/ownership,
denied assignment, expired subscription, inactive account and authority failure.
Arda had a separate frontend usage-role blocker and is corrected in its own repo.
Platform-owned product seats remain required; automatic seat allocation needs a
platform configuration contract and must respect purchased seats and revocations.


### Platform-authorized roster and revocation boundary - 2026-11-23

Owner clarified: platform subscription management alone grants/revokes product
seats. Do not add an automatic seat grant policy. Baseline member use applies
only after affirmative live platform authorization and valid coverage.
Platform issue731 was corrected to this scope; it now requests reliable seat
change/revocation notification semantics, linked to726, not automatic access.

Consume the existing GET /platform/product-roster with a ticket-bound complete
snapshot: validate product/org/workspace, assigned_seats mode, eligible subjects,
page version and unique members. Restart a changing snapshot once; never return
partial/stale authorization on failure. No periodic roster refresh or persisted
authorization copy. A no-store manager-only GET /api/platform/members reads the
current authorized roster without accepting browser-provided scope selectors.
No member-management UI or local role administration is introduced by this API.
Every protected business request still checks the subject's live product-access;
roster snapshots and previous local roles never override explicit revocation.
A cancelled seat denies subsequent requests even if the account remains logged
in. Immediate idle-page withdrawal still depends on reliable upstream events;
do not claim the currently missing seat event contract has been accepted.
Five roster regression cases cover pagination, revision race recovery, removed
members, OBO reader denial, invalid scope/eligibility, cursor loops and authority
outage. Production authorization mutation was not performed on real members.

### Authorized roster release checkpoint

PR255 default-member admission regression merged a3d95f6; required PR and main
CI45106438828 passed. PR256 authorized roster merged
25ac496642104a63a4f3cc2d081ea18df0613b5f. PR CI45106944133 and main
CI45107128212 passed:892 tests,892 pass,zero failures/skips. Candidate v0.11.7
pins25ac496; production release45107365314 is preparing its image/reviewer gate.
No DDL or runtime-variable changes. Actual production roster and revocation
acceptance remain pending. Platform issue731 now explicitly excludes automatic
seat grants and requests reliable authorization-change notification semantics.


## Owner correction: explicit roles required - 2026-11-23

The earlier implicit member baseline is rejected: no role means no permission.
Cancelled the pending production application candidate before deployment.
New authorized members need a real readonly assignment, not a fallback when roles
are empty. Administrator/member/readonly/guest define the initial product role
catalog. Existing roleless members must remain denied, including after repeated
login. No role or seat should be silently restored. Product role storage and
full operation enforcement are NOT delivered by the previously merged roster
reader. R1-R5 are tracked in ADR-003-explicit-product-roles.md; R2-R5 remain pending.

## Explicit roles implementation checkpoint - 2026-11-23

Owner/administrator/member/readonly/guest implementation is under verification.
New authorized members receive a persisted readonly assignment once; existing
roleless/inactive members stay denied. Owner transfer/bootstrap is explicit and
audited. Platform authorization revocation overrides all retained local roles.
See [R1-R5 delivery tracker](../70-workplan/60-explicit-product-roles-20261123.md).
Production migration and application deployment remain pending. Do not rerun the
cancelled implicit-member candidates or modify platform sources/variables.

### Explicit roles merged; production DB review pending

Arda PR241 merged19b9865; main45115216329 passes (96 cases,95 pass,one existing
storage skip). Karda PR259 mergedf37a421; main45115081992 passes (899/899,no skips).
Production DB review: Arda45115384853/DDL0005 and Karda45115340531/DDL0015.
No new application release yet. Full evidence and ordered continuation:
[roles delivery](60-explicit-product-roles-20261123.md).

| `198-knowledge-service-center-20261127.md` | 智能体知识服务中心六项批准范围、逐项完成及验收证据 |

| `199-knowledge-production-center-20261127.md` | 知识生产编排与发布中心批准计划、六项实施与逐项验收 |

| `201-knowledge-event-push-center-20261127.md` | 知识变更事件与外部推送中心批准计划、B1–B6逐项验收 |

- [205 实体身份与知识一致性中心](205-entity-consistency-center-20261127.md)：E1–E6及验证上线/逐项汇报全部完成，v0.12.53。

- [206 智能体知识贡献与反馈中心](206-agent-contribution-center-20261127.md)：C1–C6及两项收尾全部完成，v0.12.54。

- [207 自动化知识源连接器中心](207-automatic-connectors-center-20261127.md)：A1–A6及两项收尾全部完成，v0.12.55。

- [208 平台页面走查与问题清单](208-platform-page-walkthrough-20261127.md)：页面观察完成41/41，36项问题/改进/待复核现象；含本体建模能力结论和后续整板块建议，未实施修复。

- [209 平台功能贯通与真实状态修复](209-platform-functional-integration-20261127.md)：T1–T6及两项收尾完整计划，核心贯通已上线v0.12.56/PR399，T1–T6与两项收尾逐项确认；接口与业务验收保留项见文末。

- [217 产品运营管理中心](217-product-operations-management-center-20261129.md)

- [218 Issues走查与运营门禁修复](218-issues-review-operations-access-20261129.md)

- [219 运营配置管理工作台统一计划](219-operations-configuration-workbench-20261129.md)

- [220 产品运营团队架构实施批次](220-product-operations-architecture-batches-20261129.md)

- [221 统一知识核心验收基线](221-unified-knowledge-acceptance-baseline-20261129.md)

- [222 飞书 VX-KARDA 关键文档登记](222-feishu-architecture-document-register-20261129.md)：总索引、五份架构与实施文档、既有接入配置正本的对应关系与维护规则。

- [223 T1统一资源、知识核心与隔离底座审批计划](223-t1-unified-knowledge-core-plan-20261129.md)：T1.1–T1.6＋R1/R2，V01–V12验收，待用户批准，未实施。

- [224 T2同一生产全流程与双端工作台审批计划](224-t2-unified-production-workspaces-plan-20261129.md)：T2.1–T2.6＋R1/R2、V01–V15，待批准，未实施。


## T5软件正式交付状态

2026-11-30：T5.1–T5.6软件整体交付并上线v0.12.76/d6415affcc07e77994b78c364803cd2ad6f1af84。PR421/422合并；最终分支CI46340403866/scan46340403878及mainCI46340858273/scan46340858343全部通过，1259应用+7Java零失败/跳过。0058固定SHA迁移46341326194成功155/155表；正式部署46341516381成功。线上health/ready200确认版本与SHA，db/redis/storageConfig/Jena均ok；双域配置API匿名/伪造401，租户configuration307直接Accounts回跳，运营settings307独立门禁，RSC含重定向。首轮ready/运营页面连接超时已定点复核通过，完整证据temp/t5-live-first.json和t5-live-v76.json保留。真实员工/客户界面、实际390px/#409、正式Agent/上游协议/计量/连接器及飞书最终同步仍待验。

- [230 N1运营生产执行与计量配额贯通](230-n1-operations-execution-metering-20261130.md)：N1.1–N1.6软件已上线v0.12.77；R1/R2工程完成，真实员工/390px/供应商账单待确认。

- [231 N2 双端与运营资源闭环](231-n2-dual-workspace-business-closure-20261130.md) - approved, implementation in progress; Storage contract pending.

- [232 N2 workspace and recovery closure](232-n2-workspace-and-recovery-closure-20261130.md) - approved N2 continuation; production inventory rollout waits platform M2.
