#!/usr/bin/env python3
"""Internal HTTP gateway wrapping the local `agy` CLI sandbox.

Designed to run on an internal VM where `agy` is installed and authenticated.
Exposes unauthenticated internal endpoints for Spring Boot's RemoteAgyLlmClient:
- GET /health
- GET /api/agy/status
- POST /api/agy/complete

Runs directly with Python 3's standard library (`python3 app.py`).
"""

from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import uuid
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable

MAX_PROMPT_CHARS = 110_000
SCHEMA_FILENAME = "response-schema.json"


def configure_console_logger() -> logging.Logger:
    """Configure a console-only logger writing exclusively to stdout (no file handlers)."""
    log = logging.getLogger("agent_api")
    level_name = os.environ.get("AGY_LOG_LEVEL", "INFO").strip().upper()
    level = getattr(logging, level_name, logging.INFO)
    log.setLevel(level)
    log.propagate = False
    log.handlers.clear()

    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(level)
    handler.setFormatter(
        logging.Formatter("%(asctime)s | %(levelname)-5s | [agent-api] %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
    )
    log.addHandler(handler)
    return log


logger = configure_console_logger()


def _preview(text: str | None, limit: int = 160) -> str:
    if not text:
        return ""
    compact = re.sub(r"\s+", " ", text).strip()
    return compact[:limit] + "..." if len(compact) > limit else compact


@dataclass(frozen=True)
class AgentApiConfig:
    host: str
    port: int
    binary: str
    working_dir: str
    model: str
    timeout_seconds: int
    sandbox_enabled: bool
    disable_slash_commands: bool
    llm_only_guard: bool
    max_concurrent: int


class AgentApiError(Exception):
    """Structured error mapped directly to HTTP status and bilingual messages."""

    def __init__(self, http_status: int, error_code: str, message_vi: str, message_en: str) -> None:
        super().__init__(message_en)
        self.http_status = http_status
        self.error_code = error_code
        self.message_vi = message_vi
        self.message_en = message_en

    def to_dict(self) -> dict[str, Any]:
        return {
            "errorCode": self.error_code,
            "messageVi": self.message_vi,
            "messageEn": self.message_en,
        }


def _parse_bool_env(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_int_env(name: str, default: int, minimum: int = 1) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, int(raw.strip()))
    except ValueError:
        return default


def load_config_from_env() -> AgentApiConfig:
    script_dir = os.path.dirname(os.path.realpath(__file__))
    default_working_dir = os.path.realpath(os.path.join(script_dir, "agy"))
    return AgentApiConfig(
        host=os.environ.get("AGY_API_HOST", "0.0.0.0").strip() or "0.0.0.0",
        port=_parse_int_env("AGY_API_PORT", 8090),
        binary=os.environ.get("AGY_CLI_PATH", "agy").strip() or "agy",
        working_dir=os.environ.get("AGY_WORKING_DIR", default_working_dir).strip() or default_working_dir,
        model=os.environ.get("AGY_MODEL", "gemini-4-hydrogen-medium").strip() or "gemini-4-hydrogen-medium",
        timeout_seconds=_parse_int_env("AGY_TIMEOUT_SECONDS", 90),
        sandbox_enabled=_parse_bool_env("AGY_SANDBOX_ENABLED", True),
        disable_slash_commands=_parse_bool_env("AGY_DISABLE_SLASH_COMMANDS", True),
        llm_only_guard=_parse_bool_env("AGY_LLM_ONLY_GUARD", True),
        max_concurrent=_parse_int_env("AGY_MAX_CONCURRENT", 4),
    )


def _is_executable_file(path: str) -> bool:
    return os.path.isfile(path) and os.access(path, os.X_OK)


def resolve_binary(configured: str) -> str | None:
    if not configured or not configured.strip():
        return None
    expanded = os.path.expanduser(configured.strip())
    if "/" in expanded or "\\" in expanded:
        norm = os.path.realpath(expanded)
        return norm if _is_executable_file(norm) else None

    found = shutil.which(expanded)
    if found and _is_executable_file(os.path.realpath(found)):
        return os.path.realpath(found)

    if expanded.lower() == "agy":
        home = os.path.expanduser("~")
        candidates = [
            os.path.join(home, ".gemini", "bin", "agy"),
            os.path.join(home, ".antigravity", "antigravity", "bin", "agy"),
            "/usr/local/bin/agy",
            "/usr/bin/agy",
            "/Applications/Gemini.app/Contents/Helpers/agy",
        ]
        for cand in candidates:
            norm = os.path.realpath(cand)
            if _is_executable_file(norm):
                return norm
    return None


def _is_valid_working_dir(directory: str) -> bool:
    return (
        os.path.isdir(directory)
        and os.path.isfile(os.path.join(directory, SCHEMA_FILENAME))
        and os.path.isfile(os.path.join(directory, ".agents", "hooks.json"))
    )


def resolve_working_dir(configured: str) -> str | None:
    script_dir = os.path.dirname(os.path.realpath(__file__))
    candidates: list[str] = []
    if configured and configured.strip():
        candidates.append(os.path.expanduser(configured.strip()))
    candidates.extend([
        os.path.join(script_dir, "agy"),
        os.path.join(os.getcwd(), "agy"),
    ])
    for cand in candidates:
        norm = os.path.realpath(cand)
        if _is_valid_working_dir(norm):
            return norm
    return None


def build_prompt(messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> str:
    header_parts: list[str] = []
    for msg in messages:
        if msg.get("role") == "system" and msg.get("content") is not None:
            header_parts.append(f"[SYSTEM INSTRUCTIONS]\n{str(msg['content']).strip()}\n\n")

    header_parts.append("[OUTPUT CONTRACT]\n")
    header_parts.append(
        'You MUST respond strictly matching the provided JSON Schema: {"reply": "...", "toolCalls": [...]}.\n'
    )
    header_parts.append("NEVER execute local file tools, terminal commands, or SQL tools on disk. ")

    if not tools:
        header_parts.append(
            'No tools are enabled for this final turn: set "toolCalls": [] and write the complete answer in "reply".\n\n'
        )
    else:
        header_parts.append(
            'When you need live application data or want to propose a write confirmation card, populate "toolCalls" '
            'with {"name": "<tool_name>", "arguments": {...}} from the tool catalog below and leave "reply" empty (""). '
            'When ready to answer the user directly, set "toolCalls": [] and write your answer in "reply".\n\n'
        )
        header_parts.append("[TOOL CATALOG]\n")
        header_parts.append(json.dumps(tools, ensure_ascii=False) + "\n\n")

    header = "".join(header_parts)

    turn_blocks: list[str] = []
    for msg in messages:
        role = msg.get("role")
        if role == "system":
            continue
        content = msg.get("content") or ""
        if role == "user":
            turn_blocks.append(f"USER: {content}")
        elif role == "assistant":
            block = f"ASSISTANT: {content}"
            tool_calls = msg.get("toolCalls")
            if isinstance(tool_calls, list) and tool_calls:
                block += "\nASSISTANT_TOOL_CALLS: " + json.dumps(tool_calls, ensure_ascii=False)
            turn_blocks.append(block)
        elif role == "tool":
            tool_name = msg.get("toolName") or ""
            turn_blocks.append(f"TOOL_RESULT ({tool_name}): {content}")

    remaining_budget = max(4000, MAX_PROMPT_CHARS - len(header) - 64)
    kept_reversed: list[str] = []
    used = 0
    for block in reversed(turn_blocks):
        if kept_reversed and used + len(block) + 2 > remaining_budget:
            break
        kept_reversed.append(block)
        used += len(block) + 2

    out = [header, "[CONVERSATION & TOOL RESULTS]\n"]
    for block in reversed(kept_reversed):
        out.append(block + "\n\n")
    return "".join(out).strip()


def build_command(binary_path: str, schema_path: str, prompt: str, config: AgentApiConfig) -> list[str]:
    command = [
        binary_path,
        "--output-format",
        "json",
        "--json-schema",
        schema_path,
    ]
    if config.disable_slash_commands:
        command.append("--disable-slash-commands")
    if config.sandbox_enabled:
        command.append("--sandbox")
    if config.model and config.model.strip():
        command.extend(["--model", config.model.strip()])
    command.extend(["--print-timeout", f"{config.timeout_seconds}s", f"--print={prompt}"])
    return command


def _try_parse_json_text(raw: str | None) -> dict[str, Any] | None:
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```[a-zA-Z]*\r?\n?", "", cleaned)
        cleaned = re.sub(r"\r?\n?```$", "", cleaned).strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None


def _parse_outer_json(stdout: str | None) -> dict[str, Any] | None:
    if not stdout or not stdout.strip():
        return None
    trimmed = stdout.strip()
    direct = _try_parse_json_text(trimmed)
    if direct is not None:
        return direct
    for line in reversed(trimmed.splitlines()):
        cand = line.strip()
        if cand.startswith("{") and cand.endswith("}"):
            parsed = _try_parse_json_text(cand)
            if parsed is not None:
                return parsed
    return None


def _extract_structured_completion(node: dict[str, Any]) -> dict[str, Any]:
    reply = node.get("reply")
    reply_str = str(reply) if reply is not None else ""
    calls: list[dict[str, str]] = []
    raw_calls = node.get("toolCalls")
    if isinstance(raw_calls, list):
        idx = 1
        for tc in raw_calls:
            if not isinstance(tc, dict):
                continue
            name = str(tc.get("name") or "").strip()
            if not name:
                continue
            args_val = tc.get("arguments")
            if isinstance(args_val, dict):
                args_json = json.dumps(args_val, ensure_ascii=False)
            elif isinstance(args_val, str):
                args_json = args_val
            else:
                args_json = "{}"
            calls.append({"id": f"call-{idx}", "name": name, "argumentsJson": args_json})
            idx += 1
    return {"content": reply_str, "toolCalls": calls}


def _map_cli_failure(exit_code: int, detail: str | None) -> AgentApiError:
    lower = (detail or "").lower()
    if any(tok in lower for tok in ("429", "rate limit", "quota", "resource_exhausted")):
        return AgentApiError(
            429,
            "AGENT_RATE_LIMITED",
            "Mô hình AI đang đạt giới hạn tần suất (rate limit). Vui lòng thử lại sau ít phút.",
            "AI provider rate limit exceeded. Please try again shortly.",
        )
    return AgentApiError(
        502,
        "AGENT_UPSTREAM_ERROR",
        f"Lỗi giao tiếp với agy CLI trên máy agent (mã thoát {exit_code}). Vui lòng kiểm tra phiên đăng nhập hoặc kết nối mạng.",
        f"Failed to execute agy CLI on internal agent host (exit code {exit_code}). Check agy authentication and connectivity.",
    )


def parse_cli_output(exit_code: int, stdout: str | None, stderr: str | None) -> dict[str, Any]:
    root = _parse_outer_json(stdout)
    if root is None:
        raise _map_cli_failure(exit_code, stderr)

    status = str(root.get("status") or "").strip()
    if status and status.upper() != "SUCCESS":
        err_detail = str(root.get("error") or stderr or "")
        raise _map_cli_failure(exit_code, err_detail)

    structured = root.get("structured_output")
    if isinstance(structured, dict):
        return _extract_structured_completion(structured)

    raw_response = root.get("response")
    if isinstance(raw_response, str) and raw_response.strip():
        inner = _try_parse_json_text(raw_response)
        if inner is not None and ("reply" in inner or "toolCalls" in inner):
            return _extract_structured_completion(inner)
        return {"content": raw_response.strip(), "toolCalls": []}

    raise AgentApiError(
        502,
        "AGENT_UPSTREAM_ERROR",
        "agy CLI không trả về nội dung hợp lệ.",
        "agy CLI returned an empty response.",
    )


@dataclass(frozen=True)
class SubprocessOutcome:
    exit_code: int
    stdout: str
    stderr: str
    timed_out: bool


def default_subprocess_runner(
    command: list[str],
    cwd: str,
    extra_env: dict[str, str],
    timeout_seconds: int,
) -> SubprocessOutcome:
    env = os.environ.copy()
    env.update(extra_env)
    try:
        proc = subprocess.run(
            command,
            cwd=cwd,
            env=env,
            capture_output=True,
            text=True,
            timeout=max(1, timeout_seconds),
            stdin=subprocess.DEVNULL,
            shell=False,
        )
        return SubprocessOutcome(proc.returncode, proc.stdout or "", proc.stderr or "", False)
    except subprocess.TimeoutExpired as exc:
        out = exc.stdout.decode("utf-8", errors="replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
        err = exc.stderr.decode("utf-8", errors="replace") if isinstance(exc.stderr, bytes) else (exc.stderr or "")
        return SubprocessOutcome(-1, out, err, True)


class AgyGatewayService:
    """Thread-safe service managing `agy` status inspection and bounded LLM completions."""

    def __init__(
        self,
        config: AgentApiConfig | None = None,
        runner: Callable[[list[str], str, dict[str, str], int], SubprocessOutcome] = default_subprocess_runner,
    ) -> None:
        self.config = config or load_config_from_env()
        self.runner = runner
        self._semaphore = threading.BoundedSemaphore(value=max(1, self.config.max_concurrent))
        status = self.get_status()
        logger.info(
            "Service initialized: configured=%s, model=%s, binary=%s, workingDir=%s, "
            "timeout=%ds, maxConcurrent=%d, sandbox=%s, llmOnlyGuard=%s",
            status["configured"],
            self.config.model,
            status["binaryPath"] or "<NOT_FOUND>",
            status["workingDir"] or "<NOT_FOUND>",
            self.config.timeout_seconds,
            self.config.max_concurrent,
            self.config.sandbox_enabled,
            self.config.llm_only_guard,
        )

    def get_status(self) -> dict[str, Any]:
        binary = resolve_binary(self.config.binary)
        working_dir = resolve_working_dir(self.config.working_dir)
        status = {
            "configured": bool(binary and working_dir),
            "provider": "agy-remote",
            "model": self.config.model,
            "binaryPath": binary,
            "workingDir": working_dir,
        }
        if not status["configured"]:
            logger.warning(
                "Status check not ready: binary=%s, workingDir=%s",
                binary or "<NOT_FOUND>",
                working_dir or "<NOT_FOUND>",
            )
        return status

    def complete(self, payload: dict[str, Any]) -> dict[str, Any]:
        req_id = uuid.uuid4().hex[:8]
        req_started = time.monotonic()

        if not isinstance(payload, dict):
            logger.warning("[req=%s] Invalid non-dict JSON payload received", req_id)
            raise AgentApiError(
                400,
                "VALIDATION_FAILED",
                "Dữ liệu JSON gửi lên không hợp lệ.",
                "Invalid JSON request payload.",
            )

        messages = payload.get("messages")
        tools = payload.get("tools")
        if not isinstance(messages, list):
            logger.warning("[req=%s] Validation failed: field 'messages' is not a list", req_id)
            raise AgentApiError(
                400,
                "VALIDATION_FAILED",
                "Thiếu danh sách messages.",
                "Field 'messages' must be a list.",
            )
        if tools is None:
            tools = []
        if not isinstance(tools, list):
            logger.warning("[req=%s] Validation failed: field 'tools' is not a list", req_id)
            raise AgentApiError(
                400,
                "VALIDATION_FAILED",
                "Trường tools phải là danh sách.",
                "Field 'tools' must be a list.",
            )

        roles_summary = ",".join(str(m.get("role") or "?") for m in messages[-6:] if isinstance(m, dict))
        tool_names = [str(t.get("name") or "?") for t in tools if isinstance(t, dict)]
        latest_msg = ""
        for m in reversed(messages):
            if isinstance(m, dict) and m.get("content"):
                latest_msg = _preview(str(m.get("content")), 120)
                break
        logger.info(
            "[req=%s] Complete request: messages=%d (recentRoles=[%s]), tools=%d %s, latest=\"%s\"",
            req_id,
            len(messages),
            roles_summary,
            len(tools),
            tool_names if len(tool_names) <= 8 else f"[{len(tool_names)} tools]",
            latest_msg,
        )

        binary = resolve_binary(self.config.binary)
        if not binary:
            logger.error("[req=%s] 503 AGENT_UNAVAILABLE: agy binary not found (%s)", req_id, self.config.binary)
            raise AgentApiError(
                503,
                "AGENT_UNAVAILABLE",
                "Không tìm thấy tệp thực thi agy CLI trên máy chủ agent nội bộ.",
                "Local agy CLI executable was not found on the internal agent host. Check AGY_CLI_PATH.",
            )

        working_dir = resolve_working_dir(self.config.working_dir)
        if not working_dir:
            logger.error(
                "[req=%s] 503 AGENT_UNAVAILABLE: sandbox workingDir missing (%s)",
                req_id,
                self.config.working_dir,
            )
            raise AgentApiError(
                503,
                "AGENT_UNAVAILABLE",
                "Thư mục sandbox 'agy' (chứa response-schema.json và .agents/hooks.json) chưa sẵn sàng.",
                "Sandboxed 'agy' working directory (with response-schema.json and .agents/hooks.json) is missing.",
            )

        acquired = self._semaphore.acquire(timeout=2.0)
        if not acquired:
            logger.warning(
                "[req=%s] 429 AGENT_RATE_LIMITED: concurrency limit (%d) saturated",
                req_id,
                self.config.max_concurrent,
            )
            raise AgentApiError(
                429,
                "AGENT_RATE_LIMITED",
                "Máy chủ AI nội bộ đang bận xử lý quá nhiều yêu cầu cùng lúc. Vui lòng thử lại sau giây lát.",
                "Internal agent host concurrency limit reached. Please retry shortly.",
            )

        try:
            schema_path = os.path.realpath(os.path.join(working_dir, SCHEMA_FILENAME))
            prompt = build_prompt(messages, tools)
            command = build_command(binary, schema_path, prompt, self.config)
            extra_env = {"AGY_BACKEND_LLM_ONLY": "1"} if self.config.llm_only_guard else {}

            cmd_flags = [arg for arg in command[1:] if not arg.startswith("--print=")]
            logger.info(
                "[req=%s] Spawning agy CLI: bin=%s, cwd=%s, timeout=%ds, promptChars=%d, flags=%s, env=%s",
                req_id,
                binary,
                working_dir,
                self.config.timeout_seconds + 15,
                len(prompt),
                " ".join(cmd_flags),
                list(extra_env.keys()),
            )
            logger.debug("[req=%s] Prompt preview: %s", req_id, _preview(prompt, 500))

            cli_started = time.monotonic()
            try:
                outcome = self.runner(command, working_dir, extra_env, self.config.timeout_seconds + 15)
            except OSError as exc:
                logger.error("[req=%s] Failed to spawn agy CLI process: %s", req_id, exc)
                raise AgentApiError(
                    502,
                    "AGENT_UPSTREAM_ERROR",
                    "Không thể khởi chạy tiến trình agy CLI trên máy agent nội bộ.",
                    f"Could not start agy CLI process on internal agent host: {exc}",
                ) from exc

            cli_ms = (time.monotonic() - cli_started) * 1000.0
            logger.info(
                "[req=%s] agy CLI returned: exitCode=%d, timedOut=%s, elapsed=%.1fms, stdoutChars=%d, stderrChars=%d",
                req_id,
                outcome.exit_code,
                outcome.timed_out,
                cli_ms,
                len(outcome.stdout or ""),
                len(outcome.stderr or ""),
            )
            if (outcome.stderr or "").strip():
                logger.warning("[req=%s] agy CLI stderr: %s", req_id, _preview(outcome.stderr, 300))

            if outcome.timed_out:
                logger.error("[req=%s] 504 AGENT_TIMEOUT after %.1fms", req_id, cli_ms)
                raise AgentApiError(
                    504,
                    "AGENT_TIMEOUT",
                    "agy CLI xử lý quá thời gian cho phép. Vui lòng thử lại với yêu cầu ngắn hơn.",
                    "agy CLI timed out before returning a response. Please retry with a concise prompt.",
                )

            if outcome.exit_code != 0 and not (outcome.stdout or "").strip():
                err = _map_cli_failure(outcome.exit_code, outcome.stderr)
                logger.error("[req=%s] %d %s: %s", req_id, err.http_status, err.error_code, err.message_en)
                raise err

            try:
                parsed = parse_cli_output(outcome.exit_code, outcome.stdout, outcome.stderr)
            except AgentApiError as err:
                logger.error(
                    "[req=%s] Parse/upstream error (%d %s): %s | stdoutPreview=\"%s\"",
                    req_id,
                    err.http_status,
                    err.error_code,
                    err.message_en,
                    _preview(outcome.stdout, 200),
                )
                raise

            calls = parsed.get("toolCalls") or []
            calls_desc = ", ".join(f"{c.get('name')}({_preview(c.get('argumentsJson'), 80)})" for c in calls)
            total_ms = (time.monotonic() - req_started) * 1000.0
            logger.info(
                "[req=%s] Success in %.1fms: replyChars=%d, reply=\"%s\", toolCalls=%d [%s]",
                req_id,
                total_ms,
                len(parsed.get("content") or ""),
                _preview(parsed.get("content"), 120),
                len(calls),
                calls_desc,
            )
            return parsed
        finally:
            self._semaphore.release()


def create_http_handler(service: AgyGatewayService) -> type[BaseHTTPRequestHandler]:
    class AgyRequestHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            logger.debug("HTTP %s - %s", self.address_string(), format % args)

        def _send_json(self, status_code: int, body: dict[str, Any]) -> None:
            encoded = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)

        def do_GET(self) -> None:  # noqa: N802
            started = time.monotonic()
            path = self.path.split("?", 1)[0]
            if path in ("/health", "/api/agy/status"):
                status = service.get_status()
                self._send_json(200, status)
                logger.info(
                    "HTTP GET %s from=%s -> 200 (%.1fms) configured=%s",
                    path,
                    self.client_address[0],
                    (time.monotonic() - started) * 1000.0,
                    status["configured"],
                )
                return
            self._send_json(
                404,
                {"errorCode": "NOT_FOUND", "messageVi": "Không tìm thấy endpoint.", "messageEn": "Endpoint not found."},
            )
            logger.warning("HTTP GET %s from=%s -> 404", path, self.client_address[0])

        def do_POST(self) -> None:  # noqa: N802
            started = time.monotonic()
            path = self.path.split("?", 1)[0]
            if path != "/api/agy/complete":
                self._send_json(
                    404,
                    {
                        "errorCode": "NOT_FOUND",
                        "messageVi": "Không tìm thấy endpoint.",
                        "messageEn": "Endpoint not found.",
                    },
                )
                logger.warning("HTTP POST %s from=%s -> 404", path, self.client_address[0])
                return

            try:
                content_len = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                content_len = 0

            if content_len <= 0 or content_len > 2 * 1024 * 1024:
                self._send_json(
                    400,
                    {
                        "errorCode": "VALIDATION_FAILED",
                        "messageVi": "Kích thước dữ liệu yêu cầu không hợp lệ.",
                        "messageEn": "Invalid or missing request body.",
                    },
                )
                logger.warning("HTTP POST %s from=%s -> 400 (invalid Content-Length=%d)", path, self.client_address[0], content_len)
                return

            raw_body = self.rfile.read(content_len)
            try:
                payload = json.loads(raw_body.decode("utf-8"))
            except Exception:
                self._send_json(
                    400,
                    {
                        "errorCode": "VALIDATION_FAILED",
                        "messageVi": "Dữ liệu JSON gửi lên không đúng định dạng.",
                        "messageEn": "Malformed JSON request body.",
                    },
                )
                logger.warning("HTTP POST %s from=%s -> 400 (malformed JSON)", path, self.client_address[0])
                return

            try:
                result = service.complete(payload)
                self._send_json(200, result)
                logger.info(
                    "HTTP POST %s from=%s reqBytes=%d -> 200 (%.1fms)",
                    path,
                    self.client_address[0],
                    content_len,
                    (time.monotonic() - started) * 1000.0,
                )
            except AgentApiError as exc:
                self._send_json(exc.http_status, exc.to_dict())
                logger.warning(
                    "HTTP POST %s from=%s reqBytes=%d -> %d %s (%.1fms)",
                    path,
                    self.client_address[0],
                    content_len,
                    exc.http_status,
                    exc.error_code,
                    (time.monotonic() - started) * 1000.0,
                )
            except Exception as exc:
                self._send_json(
                    500,
                    {
                        "errorCode": "INTERNAL_ERROR",
                        "messageVi": "Lỗi nội bộ máy chủ agent.",
                        "messageEn": f"Internal agent gateway error: {exc}",
                    },
                )
                logger.exception("HTTP POST %s from=%s -> 500 unhandled exception", path, self.client_address[0])

    return AgyRequestHandler


def create_server(service: AgyGatewayService | None = None) -> ThreadingHTTPServer:
    svc = service or AgyGatewayService()
    handler_cls = create_http_handler(svc)
    return ThreadingHTTPServer((svc.config.host, svc.config.port), handler_cls)


if __name__ == "__main__":
    srv = create_server()
    server_addr = srv.server_address
    addr, port = server_addr[0], server_addr[1]
    logger.info("CTU AGY Internal Agent API listening on http://%s:%s (console-only logger)", addr, port)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down CTU AGY Internal Agent API...")
        srv.server_close()
