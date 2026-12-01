#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export AGY_API_HOST="${AGY_API_HOST:-0.0.0.0}"
export AGY_API_PORT="${AGY_API_PORT:-8090}"
export AGY_MODEL="${AGY_MODEL:-gemini-4-hydrogen-medium}"
export AGY_WORKING_DIR="${AGY_WORKING_DIR:-$SCRIPT_DIR/agy}"

echo "Starting CTU AGY Internal Agent API on ${AGY_API_HOST}:${AGY_API_PORT} (model=${AGY_MODEL})"
exec python3 "$SCRIPT_DIR/app.py"
