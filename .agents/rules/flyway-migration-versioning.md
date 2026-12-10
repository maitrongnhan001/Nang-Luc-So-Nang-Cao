---
trigger: always_on
description: Never edit existing Flyway migrations in-place; always create a new migration file with a unique version name
---

# Flyway Migration Versioning Rule

Mirror of `project/AGENTS.md` Section 10.

- **Never modify existing Flyway migration files in-place:** Do NOT edit `V1__init_schema.sql`, `V2__seed_initial_data.sql`, or any previously committed migration in `project/backend/src/main/resources/db/migration/` or `project/backend/src/main/resources/db/seed/`. Editing an existing file causes a Flyway checksum mismatch on initialized databases and prevents changes from applying.
- **Always create a new migration file with a unique version name:** Place every new schema, trigger, stored procedure, or seed change in a new file with a unique, higher version number (`V<next_version>__<short_description>.sql`, e.g., `V3__hd_hoc_phi_strict_id_hk.sql` or timestamped `V202611200014__<description>.sql`) under `project/backend/src/main/resources/db/migration/`.
- **Keep `project/AGENTS.md`, `project/.agents/rules/flyway-migration-versioning.md`, and `project/.cursor/rules/flyway-migration-versioning.mdc` in sync.**
