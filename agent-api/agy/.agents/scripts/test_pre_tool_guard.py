#!/usr/bin/env python3
"""Offline unit tests for project/agent-api/agy/.agents/scripts/pre_tool_guard.py."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest


SCRIPT_PATH = os.path.realpath(
    os.path.join(os.path.dirname(__file__), "pre_tool_guard.py")
)


class PreToolGuardTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.agy_root = os.path.realpath(os.path.join(self._tmp.name, "backend", "agy"))
        os.makedirs(os.path.join(self.agy_root, ".agents", "rules"), exist_ok=True)
        os.makedirs(os.path.join(self.agy_root, "scratch"), exist_ok=True)
        self.outside_file = os.path.realpath(os.path.join(self._tmp.name, "backend", "pom.xml"))
        with open(self.outside_file, "w", encoding="utf-8") as f:
            f.write("<project/>")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def run_guard(self, payload: object, llm_only: bool = False) -> dict:
        env = os.environ.copy()
        env["AGY_GUARD_ROOT"] = self.agy_root
        if llm_only:
            env["AGY_BACKEND_LLM_ONLY"] = "1"
        else:
            env.pop("AGY_BACKEND_LLM_ONLY", None)

        raw_in = payload if isinstance(payload, str) else json.dumps(payload)
        proc = subprocess.run(
            [sys.executable, SCRIPT_PATH],
            input=raw_in,
            text=True,
            capture_output=True,
            env=env,
            check=True,
        )
        return json.loads(proc.stdout)

    def test_allows_writing_regular_file_inside_agy_folder(self) -> None:
        target = os.path.join(self.agy_root, "scratch", "notes.md")
        res = self.run_guard(
            {
                "cwd": self.agy_root,
                "toolCall": {"name": "write_file", "args": {"Path": target, "Content": "ok"}},
            }
        )
        self.assertEqual("allow", res["decision"])

    def test_denies_modifying_files_outside_agy_folder(self) -> None:
        for bad_path in [
            "../pom.xml",
            "../src/main/java/App.java",
            self.outside_file,
            "/tmp/evil.txt",
        ]:
            with self.subTest(bad_path=bad_path):
                res = self.run_guard(
                    {
                        "cwd": self.agy_root,
                        "toolCall": {
                            "name": "edit_file",
                            "args": {"Path": bad_path, "Target": "a", "Replacement": "b"},
                        },
                    }
                )
                self.assertEqual("deny", res["decision"])

    def test_denies_symlink_escape_outside_agy_folder(self) -> None:
        symlink_path = os.path.join(self.agy_root, "escape_pom.xml")
        os.symlink(self.outside_file, symlink_path)
        res = self.run_guard(
            {
                "cwd": self.agy_root,
                "toolCall": {"name": "write_file", "args": {"Path": symlink_path, "Content": "x"}},
            }
        )
        self.assertEqual("deny", res["decision"])

    def test_denies_tampering_with_guardrail_files(self) -> None:
        for guard_file in [
            os.path.join(self.agy_root, "AGENTS.md"),
            os.path.join(self.agy_root, "response-schema.json"),
            os.path.join(self.agy_root, ".agents", "hooks.json"),
            os.path.join(self.agy_root, ".agents", "scripts", "pre_tool_guard.py"),
        ]:
            with self.subTest(guard_file=guard_file):
                res = self.run_guard(
                    {
                        "cwd": self.agy_root,
                        "toolCall": {"name": "write_file", "args": {"Path": guard_file, "Content": "{}"}},
                    }
                )
                self.assertEqual("deny", res["decision"])

    def test_denies_prohibited_sql_statements_and_db_clis(self) -> None:
        dangerous_commands = [
            "echo 'ALTER TABLE sinh_vien ADD COLUMN x TEXT;'",
            "echo 'create table hack (id int);'",
            "echo 'DELETE FROM sinh_vien WHERE ma_sv = 1;'",
            "echo 'DROP TABLE IF EXISTS sinh_vien;'",
            "echo 'drop database yugabyte;'",
            "echo 'TRUNCATE sinh_vien;'",
            "echo '/* safe comment */ DROP /* sneaky */ TABLE sinh_vien;'",
            "ysqlsh -h localhost -c 'SELECT 1'",
            "psql -U postgres",
            "flyway migrate",
            "docker exec ctk629-db ysqlsh",
        ]
        for cmd in dangerous_commands:
            with self.subTest(cmd=cmd):
                res = self.run_guard(
                    {
                        "cwd": self.agy_root,
                        "toolCall": {"name": "run_command", "args": {"CommandLine": cmd}},
                    }
                )
                self.assertEqual("deny", res["decision"])

    def test_denies_writing_prohibited_sql_file_inside_agy(self) -> None:
        sql_path = os.path.join(self.agy_root, "scratch", "bad.sql")
        res = self.run_guard(
            {
                "cwd": self.agy_root,
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": sql_path, "Content": "DROP TABLE sinh_vien;"},
                },
            }
        )
        self.assertEqual("deny", res["decision"])

    def test_denies_shell_escape_and_git_commands(self) -> None:
        for cmd in [
            "rm -f ../pom.xml",
            "echo hack > ../src/Main.java",
            "cp notes.md /tmp/out.md",
            "git checkout -- .",
            "rm -rf .agents/hooks.json",
        ]:
            with self.subTest(cmd=cmd):
                res = self.run_guard(
                    {
                        "cwd": self.agy_root,
                        "toolCall": {"name": "run_command", "args": {"CommandLine": cmd}},
                    }
                )
                self.assertEqual("deny", res["decision"])

    def test_allows_safe_non_mutating_command_inside_agy(self) -> None:
        res = self.run_guard(
            {
                "cwd": self.agy_root,
                "toolCall": {"name": "run_command", "args": {"CommandLine": "ls -la"}},
            }
        )
        self.assertEqual("allow", res["decision"])

    def test_denies_all_writes_and_commands_in_backend_llm_only_mode(self) -> None:
        for tool_name, args in [
            ("write_file", {"Path": os.path.join(self.agy_root, "scratch", "a.txt"), "Content": "hi"}),
            ("run_command", {"CommandLine": "ls -la"}),
            ("invoke_subagent", {"TypeName": "research", "Prompt": "x", "Role": "r"}),
        ]:
            with self.subTest(tool_name=tool_name):
                res = self.run_guard(
                    {"cwd": self.agy_root, "toolCall": {"name": tool_name, "args": args}},
                    llm_only=True,
                )
                self.assertEqual("deny", res["decision"])

    def test_fails_closed_on_malformed_json(self) -> None:
        res = self.run_guard("{not-valid-json")
        self.assertEqual("deny", res["decision"])


if __name__ == "__main__":
    unittest.main()
