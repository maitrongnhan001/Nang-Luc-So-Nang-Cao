---
trigger: always_on
description: Isolate agy CLI execution inside project/agent-api/agy/, block external file edits, and prohibit DDL/destructive SQL (ALTER, CREATE, DELETE, DROP, TRUNCATE)
---

# AGY CLI Sandbox & SQL Prohibition Rule

Mirror of `project/AGENTS.md` Section 13.

- **Strict working boundary (`project/agent-api/agy/`):** Any `agy` session running inside `project/agent-api/agy/` MUST NOT create, modify, move, rename, or delete files outside `project/agent-api/agy/`, and MUST NOT modify guardrail files (`project/agent-api/agy/AGENTS.md`, `project/agent-api/agy/response-schema.json`, `project/agent-api/agy/.agents/**`).
- **Prohibited SQL & DB CLIs:** Never execute or script `ALTER`, `CREATE`, `DELETE`, `DROP TABLE`, `DROP DATABASE`, `DROP SCHEMA`, `DROP INDEX`, `DROP VIEW`, `DROP FUNCTION`, `DROP PROCEDURE`, `DROP TRIGGER`, `TRUNCATE`, `GRANT`, `REVOKE`, or invoke `ysqlsh`, `psql`, `mysql`, `sqlite3`, `flyway`, or `docker exec` from `project/agent-api/agy/`.
- **Backend LLM-only mode:** Spring Boot calls the internal Python Agent API (`project/agent-api/app.py`) exclusively via `RemoteAgyLlmClient`, and the Agent API invokes `agy` with `AGY_BACKEND_LLM_ONLY=1` and `PreToolUse` hook `pre_tool_guard.py`, permitting only structured JSON `{reply, toolCalls}` output while routing all domain reads and confirmed mutations through `AgentToolRegistry`.
- **Keep `project/AGENTS.md`, `project/.agents/rules/agy-sandbox-guardrails.md`, and `project/.cursor/rules/agy-sandbox-guardrails.mdc` in sync.**
