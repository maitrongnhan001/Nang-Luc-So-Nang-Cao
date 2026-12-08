---
trigger: always_on
description: AgentRedisSyncScheduler must sync every YugabyteDB domain table to Redis snapshots without exposing credentials
---

# Redis Snapshot Sync Coverage Rule

Mirror of `project/AGENTS.md` Section 14.

- **Sync every YugabyteDB domain table to Redis:** `AgentRedisSyncScheduler` (`project/backend/src/main/java/vn/edu/ctu/distributed/agent/AgentRedisSyncScheduler.java`) MUST snapshot **all** YugabyteDB domain tables (excluding `flyway_schema_history`) into Redis `agent:snapshot:*` keys defined in `AgentSnapshotModels`.
- **Update sync coverage in the same change as any schema change:** Whenever you add, rename, or alter a table/column via Flyway migrations (`project/backend/src/main/resources/db/migration/`), update `AgentSnapshotModels`, `AgentRedisSyncScheduler` (including `AgentSnapshotMeta`), `AgentRedisQueryService`, and `AgentRedisSyncAndQueryTest` in the same change.
- **Never expose secrets in Redis snapshots:** When syncing auth/user tables (`nguoi_dung`, `quan_tri_vien`), project safe DTO fields only and **NEVER** serialize password hashes, raw passwords, or tokens (`mat_khau_hash`, `mat_khau`, `passwordHash`).
- **Keep `project/AGENTS.md`, `project/.agents/rules/redis-sync-all-tables.md`, and `project/.cursor/rules/redis-sync-all-tables.mdc` in sync.**
