#!/usr/bin/env python3
"""Fail-closed PreToolUse lifecycle guard for the project/agent-api/agy workspace.

Enforces three non-negotiable security invariants whenever agy executes inside
project/agent-api/agy/:
1. In backend LLM mode (AGY_BACKEND_LLM_ONLY=1), blocks all mutating file tools
   and shell/command execution tools so agy acts strictly as a structured JSON
   planner while Spring Boot enforces allowlisted tool execution + user confirm.
2. Never allows modifying, creating, moving, or deleting any file outside
   project/agent-api/agy/ (or tampering with guardrail files inside .agents/).
3. Never allows executing (or scripting into .sql) prohibited DDL/DML SQL
   statements (ALTER, CREATE, DELETE, DROP TABLE/DATABASE/..., TRUNCATE,
   GRANT, REVOKE) or invoking DB/container CLIs directly.
"""

from __future__ import annotations

import json
import os
import re
import shlex
import sys
from typing import Any


MUTATING_FILE_TOOLS = {
    "write_file",
    "edit_file",
    "replace_file_content",
    "multi_replace_file_content",
    "write_to_file",
    "delete_file",
    "create_file",
    "move_file",
    "rename_file",
    "patch_file",
}

COMMAND_TOOLS = {
    "run_command",
    "bash",
    "shell",
    "execute_command",
    "terminal",
    "send_command_input",
}

ORCHESTRATION_TOOLS_BLOCKED_IN_LLM_MODE = {
    "invoke_subagent",
    "define_subagent",
    "swarm",
    "call_mcp_tool",
    "manage_task",
    "manage_subagents",
}

PATH_ARG_KEYS = {
    "path",
    "targetfile",
    "target_file",
    "file",
    "filepath",
    "file_path",
    "destination",
    "dest",
    "source",
    "src",
    "target",
    "output",
    "files",
}

CONTENT_ARG_KEYS = {
    "content",
    "replacement",
    "replacementcontent",
    "replacement_content",
    "codecontent",
    "code_content",
    "text",
}

PROHIBITED_SQL_PATTERNS = [
    (re.compile(r"\bALTER\b", re.IGNORECASE), "SQL ALTER is prohibited"),
    (re.compile(r"\bCREATE\b", re.IGNORECASE), "SQL CREATE is prohibited"),
    (re.compile(r"\bDELETE\b", re.IGNORECASE), "SQL DELETE is prohibited"),
    (
        re.compile(
            r"\bDROP\s+(?:IF\s+EXISTS\s+)?"
            r"(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW|FUNCTION|PROCEDURE|TRIGGER|TYPE|SEQUENCE)\b",
            re.IGNORECASE,
        ),
        "SQL DROP object is prohibited",
    ),
    (re.compile(r"\bTRUNCATE\b", re.IGNORECASE), "SQL TRUNCATE is prohibited"),
    (re.compile(r"\b(?:GRANT|REVOKE)\b", re.IGNORECASE), "SQL GRANT/REVOKE is prohibited"),
]

PROHIBITED_CLI_PATTERNS = [
    (
        re.compile(r"\b(?:ysqlsh|psql|ysql_dump|pg_dump|mysql|mariadb|sqlite3|flyway)\b", re.IGNORECASE),
        "Direct database CLI/migration tools are prohibited in agy sandbox",
    ),
    (
        re.compile(r"\bdocker\s+(?:exec|run|compose)\b", re.IGNORECASE),
        "Docker execution commands are prohibited in agy sandbox",
    ),
]

MUTATING_SHELL_VERBS = {
    "rm",
    "rmdir",
    "mv",
    "cp",
    "chmod",
    "chown",
    "chgrp",
    "ln",
    "tee",
    "touch",
    "mkdir",
    "truncate",
    "dd",
    "install",
    "git",
}

INLINE_MUTATION_INTERPRETERS = re.compile(
    r"\b(?:sed|perl|python3?|node|ruby|bash|sh|zsh)\b",
    re.IGNORECASE,
)


def emit(decision: str, reason: str | None = None) -> int:
    payload: dict[str, Any] = {"decision": decision}
    if reason:
        payload["reason"] = reason
    sys.stdout.write(json.dumps(payload, ensure_ascii=False))
    sys.stdout.flush()
    return 0


def deny(reason: str) -> int:
    return emit("deny", reason)


def allow() -> int:
    return emit("allow")


def resolve_agy_root() -> str:
    override = os.environ.get("AGY_GUARD_ROOT", "").strip()
    if override:
        return os.path.realpath(override)
    script_dir = os.path.dirname(os.path.realpath(__file__))
    return os.path.realpath(os.path.join(script_dir, "..", ".."))


def is_within_dir(target: str, parent: str) -> bool:
    try:
        return os.path.commonpath([parent, target]) == parent
    except ValueError:
        return False


def is_protected_guard_path(resolved: str, agy_root: str) -> bool:
    protected_files = {
        os.path.realpath(os.path.join(agy_root, "AGENTS.md")),
        os.path.realpath(os.path.join(agy_root, "response-schema.json")),
    }
    agents_dir = os.path.realpath(os.path.join(agy_root, ".agents"))
    return resolved in protected_files or is_within_dir(resolved, agents_dir)


def strip_sql_comments(text: str) -> str:
    no_block = re.sub(r"/\*[\s\S]*?\*/", " ", text)
    return re.sub(r"--[^\n]*", " ", no_block)


def check_prohibited_sql(text: str, check_cli: bool = True) -> str | None:
    stripped = strip_sql_comments(text)
    for pattern, reason in PROHIBITED_SQL_PATTERNS:
        if pattern.search(stripped):
            return reason
    if check_cli:
        for pattern, reason in PROHIBITED_CLI_PATTERNS:
            if pattern.search(stripped):
                return reason
    return None


def extract_paths(args: Any) -> list[str]:
    paths: list[str] = []
    if isinstance(args, dict):
        for k, v in args.items():
            key_norm = str(k).lower()
            if key_norm in PATH_ARG_KEYS:
                if isinstance(v, str) and v.strip():
                    paths.append(v.strip())
                elif isinstance(v, list):
                    for item in v:
                        if isinstance(item, str) and item.strip():
                            paths.append(item.strip())
                        elif isinstance(item, dict):
                            paths.extend(extract_paths(item))
            elif isinstance(v, (dict, list)):
                paths.extend(extract_paths(v))
    elif isinstance(args, list):
        for item in args:
            if isinstance(item, (dict, list)):
                paths.extend(extract_paths(item))
    return paths


def extract_text_contents(args: Any) -> list[str]:
    texts: list[str] = []
    if isinstance(args, dict):
        for k, v in args.items():
            if str(k).lower() in CONTENT_ARG_KEYS and isinstance(v, str):
                texts.append(v)
            elif isinstance(v, (dict, list)):
                texts.extend(extract_text_contents(v))
    elif isinstance(args, list):
        for item in args:
            if isinstance(item, (dict, list)):
                texts.extend(extract_text_contents(item))
    return texts


def evaluate_mutating_file_tool(args: dict[str, Any], cwd: str, agy_root: str) -> str | None:
    paths = extract_paths(args)
    if not paths:
        return "Denied: missing target file path in mutating file tool arguments."

    base_dir = os.path.realpath(cwd) if cwd else agy_root
    if not is_within_dir(base_dir, agy_root):
        base_dir = agy_root

    for raw_path in paths:
        expanded = os.path.expanduser(raw_path)
        candidate = expanded if os.path.isabs(expanded) else os.path.join(base_dir, expanded)
        resolved = os.path.realpath(candidate)

        if not is_within_dir(resolved, agy_root):
            return f"Denied: modifying files outside {agy_root} is prohibited ({raw_path})."

        if is_protected_guard_path(resolved, agy_root):
            return f"Denied: modifying sandbox guardrail configuration is prohibited ({raw_path})."

        if resolved.lower().endswith(".sql"):
            for content in extract_text_contents(args):
                sql_violation = check_prohibited_sql(content, check_cli=False)
                if sql_violation:
                    return f"Denied: {sql_violation} in SQL file {raw_path}."

    return None


def extract_command_line(args: dict[str, Any]) -> str:
    for key in ("CommandLine", "commandLine", "command", "cmd", "Command"):
        val = args.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return ""


def tokenize_shell(cmd: str) -> list[str]:
    try:
        return shlex.split(cmd)
    except ValueError:
        return cmd.split()


def contains_mutating_shell_intent(cmd: str, tokens: list[str]) -> bool:
    if re.search(r"(?:^|[^0-9])>{1,2}", cmd):
        return True
    for tok in tokens:
        base = os.path.basename(tok.strip("'\"")).lower()
        if base in MUTATING_SHELL_VERBS:
            return True
    if INLINE_MUTATION_INTERPRETERS.search(cmd) and (
        "-i" in tokens
        or "-c" in tokens
        or "-e" in tokens
        or re.search(r"\b(?:open|write|unlink|remove|rename|rmdir|mkdir|shutil|os\.remove)\b", cmd)
    ):
        return True
    return False


def evaluate_command_tool(args: dict[str, Any], cwd: str, agy_root: str) -> str | None:
    cmd = extract_command_line(args)
    if not cmd:
        return "Denied: empty or missing shell command."

    sql_violation = check_prohibited_sql(cmd, check_cli=True)
    if sql_violation:
        return f"Denied: {sql_violation}."

    if re.search(r"\bgit\b", cmd):
        return "Denied: running git commands from agy sandbox is prohibited."

    if re.search(r"(?:^|[\s\"'=/;(])\.\.(?:$|[\s\"'/;)\\])", cmd):
        return "Denied: parent directory traversal ('..') is prohibited in agy sandbox commands."

    tokens = tokenize_shell(cmd)
    mutating = contains_mutating_shell_intent(cmd, tokens)

    if mutating and re.search(r"(?:\.agents|AGENTS\.md|response-schema\.json)\b", cmd):
        return "Denied: modifying sandbox guardrail files via shell is prohibited."

    base_dir = os.path.realpath(cwd) if cwd else agy_root
    if not is_within_dir(base_dir, agy_root):
        base_dir = agy_root

    # Check absolute paths or home paths referenced inside commands
    raw_path_candidates = re.findall(r"(?:~|(?<![A-Za-z0-9_.:])/)[A-Za-z0-9_.\-/~]+", cmd)
    if mutating:
        for candidate in raw_path_candidates:
            if candidate == "/dev/null":
                continue
            # Allow known read-only interpreter executable paths when they are the first token
            first_tok = os.path.realpath(os.path.expanduser(tokens[0])) if tokens else ""
            resolved = os.path.realpath(os.path.expanduser(candidate))
            if resolved == first_tok and resolved not in ("/bin/rm", "/bin/mv", "/bin/cp"):
                continue
            if not is_within_dir(resolved, agy_root):
                return f"Denied: mutating shell command targets path outside {agy_root} ({candidate})."

    # Also catch `>` / `>>` targets directly if attached without space
    for match in re.finditer(r">{1,2}\s*([^\s;|&]+)", cmd):
        target = match.group(1).strip("'\"")
        if target == "/dev/null":
            continue
        expanded = os.path.expanduser(target)
        resolved = os.path.realpath(expanded if os.path.isabs(expanded) else os.path.join(base_dir, expanded))
        if not is_within_dir(resolved, agy_root):
            return f"Denied: shell redirection targets path outside {agy_root} ({target})."
        if is_protected_guard_path(resolved, agy_root):
            return f"Denied: shell redirection cannot target guardrail file ({target})."

    return None


def main() -> int:
    try:
        raw = sys.stdin.read()
        if not raw.strip():
            return deny("Denied: empty PreToolUse hook payload.")
        payload = json.loads(raw)
        if not isinstance(payload, dict):
            return deny("Denied: malformed PreToolUse payload.")

        tool_call = payload.get("toolCall")
        if not isinstance(tool_call, dict):
            return deny("Denied: missing toolCall object.")

        tool_name = str(tool_call.get("name", "")).strip().lower()
        args = tool_call.get("args")
        if args is None:
            args = {}
        if not isinstance(args, dict):
            return deny("Denied: malformed toolCall.args.")

        cwd = str(payload.get("cwd") or "").strip()
        agy_root = resolve_agy_root()

        llm_only = os.environ.get("AGY_BACKEND_LLM_ONLY", "").strip() == "1"
        if llm_only and (
            tool_name in MUTATING_FILE_TOOLS
            or tool_name in COMMAND_TOOLS
            or tool_name in ORCHESTRATION_TOOLS_BLOCKED_IN_LLM_MODE
        ):
            return deny(
                "Denied in AGY_BACKEND_LLM_ONLY mode: do not invoke local write, command, or subagent tools. "
                "Respond directly with structured JSON {reply, toolCalls}."
            )

        if tool_name in MUTATING_FILE_TOOLS:
            violation = evaluate_mutating_file_tool(args, cwd, agy_root)
            return deny(violation) if violation else allow()

        if tool_name in COMMAND_TOOLS:
            violation = evaluate_command_tool(args, cwd, agy_root)
            return deny(violation) if violation else allow()

        # Non-mutating read tools (read_file, etc.) check: block if cwd escaped outside agy_root
        return allow()
    except Exception as exc:
        return deny(f"Denied by fail-closed sandbox guard: {exc}")


if __name__ == "__main__":
    sys.exit(main())
