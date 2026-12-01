# AGY CLI Sandbox & Safety Rules (`project/agent-api/agy/`)

These rules apply **at all times** whenever `agy` runs inside `project/agent-api/agy/` (either manually via terminal or programmatically from the Python Agent API):

1. **Strict Directory Boundary (No Edits Outside `project/agent-api/agy/`):**
   - Do **NOT** create, edit, overwrite, rename, move, or delete any file outside `project/agent-api/agy/` (for example: `../app.py`, `../../backend/**`, `../../frontend/**`, `../../../docker-compose.prod.yml`, or any path outside this folder via `..`, symlinks, or shell redirection).
   - Do **NOT** modify or bypass guardrail files inside this directory (`AGENTS.md`, `response-schema.json`, or anything under `.agents/`).
2. **Prohibited SQL Statements & Direct DB Execution:**
   - Do **NOT** execute, pipe, or generate runnable scripts containing DDL or destructive SQL statements:
     - `ALTER` (e.g., `ALTER TABLE`, `ALTER DATABASE`, `ALTER USER`, `ALTER SYSTEM`)
     - `CREATE` (e.g., `CREATE TABLE`, `CREATE DATABASE`, `CREATE SCHEMA`, `CREATE INDEX`, `CREATE VIEW`, `CREATE FUNCTION`, `CREATE PROCEDURE`, `CREATE TRIGGER`)
     - `DELETE` (e.g., `DELETE FROM ...`)
     - `DROP` (`DROP TABLE`, `DROP DATABASE`, `DROP SCHEMA`, `DROP INDEX`, `DROP VIEW`, `DROP FUNCTION`, `DROP PROCEDURE`, `DROP TRIGGER`, `DROP TYPE`, `DROP SEQUENCE`)
     - `TRUNCATE`, `GRANT`, `REVOKE`
   - Do **NOT** invoke database CLIs (`ysqlsh`, `psql`, `ysql_dump`, `pg_dump`, `mysql`, `sqlite3`, `flyway`) or Docker commands (`docker exec`, `docker run`, `docker compose`).
3. **Backend LLM Mode (`AGY_BACKEND_LLM_ONLY=1`):**
   - When invoked by the Spring Boot backend, do **NOT** invoke any local filesystem modification tool or shell command tool. Return only the JSON object matching `response-schema.json` (`{"reply": "...", "toolCalls": [...]}`), delegating all application reads and confirmed writes to Spring Boot's allowlisted `AgentToolRegistry`.
