---
trigger: always_on
description: Enforce strict project/agent-api/agy sandbox boundary and prohibit DDL/destructive SQL (ALTER, CREATE, DELETE, DROP, TRUNCATE)
---

# AGY Sandbox Guardrails

- **Directory boundary:** Never create, modify, move, rename, or delete any file outside `project/agent-api/agy/`, and never modify guardrail files (`AGENTS.md`, `response-schema.json`, `.agents/**`).
- **SQL prohibition:** Never execute or run commands/scripts containing `ALTER`, `CREATE`, `DELETE`, `DROP TABLE`, `DROP DATABASE`, `DROP SCHEMA`, `DROP INDEX`, `DROP VIEW`, `DROP FUNCTION`, `DROP PROCEDURE`, `DROP TRIGGER`, `TRUNCATE`, `GRANT`, `REVOKE`, or direct DB/container CLIs (`ysqlsh`, `psql`, `mysql`, `sqlite3`, `flyway`, `docker exec`).
- **Backend invocation mode:** When running with `AGY_BACKEND_LLM_ONLY=1`, never execute local file-write or shell tools; respond strictly with JSON conforming to `response-schema.json`.
