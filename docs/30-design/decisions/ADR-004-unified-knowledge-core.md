# ADR-004: Unified knowledge core, explicit stewardship and open publications

Date: 2026-11-29. Status: Accepted by owner on 2026-11-29. The owner authorizes design correction, detailed design, batch and acceptance baselines, then staged delivery. This acceptance does not itself authorize destructive data removal or bypass batch delivery gates.

## Context

The owner confirms there is no production knowledge corpus: only small development/test data, so corpus migration preservation is not a design driver. The current tenant knowledge model requires workspace ownership while public_library/public_artifact/public_release/public_job form a second core. Permanent adapters would preserve this split. Identity, authorization, audit and platform integration records are outside disposable corpus scope.

## Proposed decision

1. Use one typed knowledge domain, PostgreSQL authority, release model, production workflow and service reference system. Retire the independent public knowledge core after verified cutover; no permanent dual write/backend. Preserve reusable implementation capabilities rather than their incorrect scope assumptions.
2. Separate management space, maintenance team, knowledge base, release audience and service collection. A platform space and each tenant can contain many knowledge bases. Teams collaborate through scoped maintenance relations; no synthetic tenant/workspace for platform assets.
3. Keep a modular monolith with durable workers/outbox, object storage, existing PostgreSQL vector/text capabilities, G6 and Jena projections. Do not add graph/auth/message platforms without a demonstrated requirement.
4. Centralize authorization and scoped repositories; add tested PostgreSQL row-scope defense with non-bypass service roles, transaction-local context and composite scope references. Keep workforce/customer authentication authorities distinct.
5. Approved public platform releases are open by default to all trusted platform agents and tenants. No per-agent allowlist or tenant opt-in is required. Explicit restrictions narrow scope; drafts/private libraries remain protected. Source originals/export follow explicit publication rights, not automatic rights transfer.
6. Support contribution-and-merge plus explicitly scoped direct collaboration. One accountable team per library, many collaborating teams, provenance/CAS and independent review. Joining maintenance is not consumer admission; withdrawal removes future maintenance rights, not publication by default.
7. Compose multiple libraries by versioned references for retrieval/context; no implicit fact/entity merge and no private-to-public promotion. Check revocation despite pinned versions and reconstructable projections.
8. Separate operations-only configuration, product defaults/mandatory boundaries and tenant overrides. Every configurable item requires a declared merge rule, effective source and real consumer.

## Alternatives rejected

UI-only reuse leaves two domains. Permanent dual repositories are an unnecessary legacy compromise without a real corpus. Immediate microservices/per-tenant databases add coordination and operational complexity without a demonstrated requirement. One generic JSON/EAV artifact table or graph database as sole authority weakens typed relationships and transactional governance.

## Consequences and safeguards

More up-front model and authorization work is required; benefits are single behavior and fewer future branches. No blanket database reset. Verify actual datasets/callers, preserve identity/audit/contracts, freeze old writes, switch to one core, then retire old paths. Historical API compatibility may translate into the new core only. Rollback must not restore obsolete policy bypasses.

The proposed default public read path must not inherit a Karda private-management subscription requirement unintentionally; trusted platform service identity and metering contracts still apply. Missing external contracts are explicit integration gaps, not reasons to fake identities.

Evidence, scenario reasoning, remaining implementation gates and detailed rationale: [380](../380-unified-knowledge-architecture-decision-review.md). This is a design review, not runtime validation. Supersedes only conflicting proposed portions of370/220; ADR001/002 and current platform-owned identity/authorization constraints remain.
