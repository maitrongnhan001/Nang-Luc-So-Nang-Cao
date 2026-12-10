import json
import os
import stat
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import app as agent_app  # noqa: E402


class AgentApiTest(unittest.TestCase):
    def _make_temp_sandbox(self, tmpdir: str) -> tuple[str, str]:
        agy_dir = os.path.join(tmpdir, "agy")
        os.makedirs(os.path.join(agy_dir, ".agents"), exist_ok=True)
        with open(os.path.join(agy_dir, "response-schema.json"), "w", encoding="utf-8") as fh:
            fh.write("{}")
        with open(os.path.join(agy_dir, ".agents", "hooks.json"), "w", encoding="utf-8") as fh:
            fh.write("{}")

        fake_bin = os.path.join(tmpdir, "fake-agy")
        with open(fake_bin, "w", encoding="utf-8") as fh:
            fh.write("#!/bin/sh\necho ok\n")
        os.chmod(fake_bin, stat.S_IRWXU)
        return fake_bin, agy_dir

    def _base_config(self, binary: str, working_dir: str) -> agent_app.AgentApiConfig:
        return agent_app.AgentApiConfig(
            host="127.0.0.1",
            port=0,
            binary=binary,
            working_dir=working_dir,
            model="gemini-4-hydrogen-medium",
            timeout_seconds=90,
            sandbox_enabled=True,
            disable_slash_commands=True,
            llm_only_guard=True,
            max_concurrent=2,
        )

    def test_status_configured_and_missing_binary(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            fake_bin, agy_dir = self._make_temp_sandbox(tmpdir)

            svc = agent_app.AgyGatewayService(self._base_config(fake_bin, agy_dir))
            st = svc.get_status()
            self.assertTrue(st["configured"])
            self.assertEqual("agy-remote", st["provider"])
            self.assertEqual("gemini-4-hydrogen-medium", st["model"])

            missing_svc = agent_app.AgyGatewayService(
                self._base_config(os.path.join(tmpdir, "missing-agy"), agy_dir)
            )
            self.assertFalse(missing_svc.get_status()["configured"])
            with self.assertRaises(agent_app.AgentApiError) as ctx:
                missing_svc.complete({"messages": [{"role": "user", "content": "hi"}], "tools": []})
            self.assertEqual(503, ctx.exception.http_status)
            self.assertEqual("AGENT_UNAVAILABLE", ctx.exception.error_code)

    def test_complete_builds_guarded_command_and_parses_tool_calls(self) -> None:
        captured: dict[str, object] = {}

        def fake_runner(
            cmd: list[str], cwd: str, env: dict[str, str], timeout_sec: int
        ) -> agent_app.SubprocessOutcome:
            captured["cmd"] = cmd
            captured["cwd"] = cwd
            captured["env"] = env
            captured["timeout_sec"] = timeout_sec
            stdout = json.dumps(
                {
                    "status": "SUCCESS",
                    "structured_output": {
                        "reply": "",
                        "toolCalls": [{"name": "search_students", "arguments": {"q": "Anh"}}],
                    },
                }
            )
            return agent_app.SubprocessOutcome(0, stdout, "", False)

        with tempfile.TemporaryDirectory() as tmpdir:
            fake_bin, agy_dir = self._make_temp_sandbox(tmpdir)
            svc = agent_app.AgyGatewayService(self._base_config(fake_bin, agy_dir), runner=fake_runner)

            res = svc.complete(
                {
                    "messages": [
                        {"role": "system", "content": "Sys"},
                        {"role": "user", "content": "Tìm Anh"},
                    ],
                    "tools": [
                        {"name": "search_students", "description": "Search", "parametersSchema": {"type": "object"}}
                    ],
                }
            )

            self.assertEqual("", res["content"])
            self.assertEqual(1, len(res["toolCalls"]))
            self.assertEqual("call-1", res["toolCalls"][0]["id"])
            self.assertEqual("search_students", res["toolCalls"][0]["name"])
            self.assertIn("Anh", res["toolCalls"][0]["argumentsJson"])

            cmd = captured["cmd"]
            assert isinstance(cmd, list)
            self.assertIn("--sandbox", cmd)
            self.assertIn("--disable-slash-commands", cmd)
            self.assertIn("--output-format", cmd)
            self.assertIn("json", cmd)
            self.assertIn("gemini-4-hydrogen-medium", cmd)
            self.assertTrue(any(arg.startswith("--print=") and "Tìm Anh" in arg for arg in cmd))
            self.assertTrue(
                any(arg.startswith("--print=") and agent_app.BUSINESS_ONLY_POLICY in arg for arg in cmd)
            )
            self.assertEqual(os.path.realpath(agy_dir), captured["cwd"])
            self.assertEqual({"AGY_BACKEND_LLM_ONLY": "1"}, captured["env"])
            self.assertEqual(105, captured["timeout_sec"])

    def test_error_mapping_and_http_server(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            fake_bin, agy_dir = self._make_temp_sandbox(tmpdir)
            mode = {"value": "ok"}

            def fake_runner(
                _cmd: list[str], _cwd: str, _env: dict[str, str], _timeout_sec: int
            ) -> agent_app.SubprocessOutcome:
                if mode["value"] == "timeout":
                    return agent_app.SubprocessOutcome(-1, "", "", True)
                if mode["value"] == "rate":
                    return agent_app.SubprocessOutcome(
                        1, json.dumps({"status": "ERROR", "error": "HTTP 429 rate limit exceeded"}), "", False
                    )
                if mode["value"] == "fail":
                    return agent_app.SubprocessOutcome(1, "", "auth error", False)
                return agent_app.SubprocessOutcome(
                    0,
                    json.dumps({"status": "SUCCESS", "structured_output": {"reply": "Xin chào", "toolCalls": []}}),
                    "",
                    False,
                )

            svc = agent_app.AgyGatewayService(self._base_config(fake_bin, agy_dir), runner=fake_runner)
            server = agent_app.create_server(svc)
            port = server.server_address[1]
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()

            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/agy/status") as resp:
                    self.assertEqual(200, resp.status)
                    status_body = json.loads(resp.read().decode("utf-8"))
                    self.assertTrue(status_body["configured"])

                req_payload = json.dumps({"messages": [{"role": "user", "content": "hi"}], "tools": []}).encode("utf-8")

                req = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/agy/complete",
                    data=req_payload,
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req) as resp:
                    self.assertEqual(200, resp.status)
                    ok_body = json.loads(resp.read().decode("utf-8"))
                    self.assertEqual("Xin chào", ok_body["content"])

                for m, expected_code, expected_err in [
                    ("timeout", 504, "AGENT_TIMEOUT"),
                    ("rate", 429, "AGENT_RATE_LIMITED"),
                    ("fail", 502, "AGENT_UPSTREAM_ERROR"),
                ]:
                    mode["value"] = m
                    err_req = urllib.request.Request(
                        f"http://127.0.0.1:{port}/api/agy/complete",
                        data=req_payload,
                        headers={"Content-Type": "application/json"},
                        method="POST",
                    )
                    with self.assertRaises(urllib.error.HTTPError) as http_ctx:
                        urllib.request.urlopen(err_req)
                    self.assertEqual(expected_code, http_ctx.exception.code)
                    err_body = json.loads(http_ctx.exception.read().decode("utf-8"))
                    self.assertEqual(expected_err, err_body["errorCode"])
            finally:
                server.shutdown()
                server.server_close()

    def test_gemini_mode_builds_payload_and_parses_function_calls(self) -> None:
        captured: dict[str, object] = {}

        def fake_gemini_requester(url: str, api_key: str, payload: dict, timeout_s: int) -> tuple[int, str]:
            captured["url"] = url
            captured["api_key"] = api_key
            captured["payload"] = payload
            captured["timeout"] = timeout_s
            return (
                200,
                json.dumps(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "role": "model",
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "name": "get_student_summary",
                                                "args": {},
                                            }
                                        }
                                    ],
                                }
                            }
                        ]
                    }
                ),
            )

        with tempfile.TemporaryDirectory() as tmpdir:
            fake_bin, agy_dir = self._make_temp_sandbox(tmpdir)
            cfg = agent_app.AgentApiConfig(
                host="127.0.0.1",
                port=0,
                binary=fake_bin,
                working_dir=agy_dir,
                model="gemini-4-hydrogen-low",
                timeout_seconds=90,
                sandbox_enabled=True,
                disable_slash_commands=True,
                llm_only_guard=True,
                max_concurrent=2,
                gemini_api_key="AQ.test_key_123",
                gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
                gemini_model="gemini-flash-latest",
                backend_mode="gemini",
            )
            svc = agent_app.AgyGatewayService(cfg, gemini_requester=fake_gemini_requester)
            st = svc.get_status()
            self.assertTrue(st["configured"])
            self.assertEqual("gemini", st["provider"])
            self.assertEqual("gemini-flash-latest", st["model"])

            out = svc.complete(
                {
                    "messages": [
                        {"role": "system", "content": "You are helpful."},
                        {"role": "user", "content": "Thống kê sinh viên?"},
                    ],
                    "tools": [
                        {
                            "name": "get_student_summary",
                            "description": "Get student counts",
                            "parametersSchema": {"type": "object", "properties": {}, "required": []},
                        }
                    ],
                }
            )
            self.assertEqual(
                "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
                captured["url"],
            )
            self.assertEqual("AQ.test_key_123", captured["api_key"])
            self.assertEqual("", out["content"])
            self.assertEqual(1, len(out["toolCalls"]))
            self.assertTrue(out["toolCalls"][0]["id"].startswith("gem-"))
            self.assertEqual("get_student_summary", out["toolCalls"][0]["name"])
            self.assertEqual("{}", out["toolCalls"][0]["argumentsJson"])

            payload = captured["payload"]
            assert isinstance(payload, dict)
            sys_text = payload["systemInstruction"]["parts"][0]["text"]
            self.assertIn(agent_app.BUSINESS_ONLY_POLICY, sys_text)

            no_sys_payload = agent_app.build_gemini_payload(
                [{"role": "user", "content": "Kiến trúc hệ thống là gì?"}],
                [],
            )
            self.assertIn(
                agent_app.BUSINESS_ONLY_POLICY,
                no_sys_payload["systemInstruction"]["parts"][0]["text"],
            )


if __name__ == "__main__":
    unittest.main()
