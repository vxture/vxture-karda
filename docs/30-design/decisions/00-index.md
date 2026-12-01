# ADR register (architecture decision records)

Append-only log of architecture decisions for this repo. Each ADR is a file named
`ADR-NNN-slug.md` with a stable, never-reused, never-renumbered ID (taxonomy
meta-rule section 4). New decisions append; IDs may skip.

| ID | Title | Status | Date |
|----|-------|--------|------|
| ADR-001 | Adopt platform ADR-007 database naming (`vx_karda_db`) | accepted | 2026-08-10 |
| ADR-002 | The vector index store is Postgres (JSONB + in-process similarity) | accepted | 2026-08-18 |

- [ADR-003: Explicit product roles and default assignment](ADR-003-explicit-product-roles.md) - runtime implementation pending; supersedes implicit member access.

- [ADR-004 统一知识核心（Accepted）](ADR-004-unified-knowledge-core.md)

- [ADR-005 统一知识工作台与路由边界（Accepted）](ADR-005-single-knowledge-workbench.md)：知识页面与业务代码必须唯一；配置管理待定，整改未实施。
