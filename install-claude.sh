#!/usr/bin/env bash
set -euo pipefail

DEFAULT_MARKETPLACE_SOURCE="EdvinToome/mcpdebug-plugin"
DEFAULT_MARKETPLACE_NAME="edvin-toome-plugins"
DEFAULT_PLUGIN_NAME="mcpdebug-plugin"
DEFAULT_SCOPE="user"
DEFAULT_PYTHON314="python3.14"
DEFAULT_CLAUDE_DIR="${HOME}/.claude"

prompt() {
  local label="$1"
  local default="$2"
  local value=""

  if [ -t 0 ]; then
    read -r -p "${label} [${default}]: " value
  fi

  if [ -z "$value" ]; then
    value="$default"
  fi

  printf '%s' "$value"
}

require_command() {
  local command_name="$1"
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Missing required command: ${command_name}" >&2
    exit 1
  fi
}

marketplace_exists() {
  local marketplace_name="$1"
  claude plugin marketplace list 2>/dev/null | grep -Fq "❯ ${marketplace_name}"
}

find_cached_plugin_dir() {
  local claude_dir="$1"
  local marketplace_name="$2"
  local plugin_name="$3"
  find "${claude_dir}/plugins/cache/${marketplace_name}/${plugin_name}" -mindepth 1 -maxdepth 1 -type d | sort | tail -n 1
}

MARKETPLACE_SOURCE="${MCPDEBUG_CLAUDE_MARKETPLACE_SOURCE:-$(prompt "Claude marketplace source" "$DEFAULT_MARKETPLACE_SOURCE")}"
MARKETPLACE_NAME="${MCPDEBUG_CLAUDE_MARKETPLACE_NAME:-$(prompt "Claude marketplace name" "$DEFAULT_MARKETPLACE_NAME")}"
PLUGIN_NAME="${MCPDEBUG_CLAUDE_PLUGIN_NAME:-$(prompt "Claude plugin name" "$DEFAULT_PLUGIN_NAME")}"
SCOPE="${MCPDEBUG_CLAUDE_SCOPE:-$(prompt "Install scope" "$DEFAULT_SCOPE")}"
PYTHON314_CMD="${MCPDEBUG_PYTHON314:-$(prompt "python3.14 command" "$DEFAULT_PYTHON314")}"
CLAUDE_DIR="${MCPDEBUG_CLAUDE_DIR:-$(prompt "Claude home directory" "$DEFAULT_CLAUDE_DIR")}"

require_command claude
require_command "$PYTHON314_CMD"

if ! marketplace_exists "$MARKETPLACE_NAME"; then
  claude plugin marketplace add "$MARKETPLACE_SOURCE"
fi

claude plugin install "${PLUGIN_NAME}@${MARKETPLACE_NAME}" --scope "$SCOPE" || \
claude plugin update "$PLUGIN_NAME" --scope "$SCOPE"

CACHED_PLUGIN_DIR="$(find_cached_plugin_dir "$CLAUDE_DIR" "$MARKETPLACE_NAME" "$PLUGIN_NAME")"

if [ -z "$CACHED_PLUGIN_DIR" ]; then
  echo "Claude installed the plugin, but the cached plugin directory was not found." >&2
  echo "Expected under: ${CLAUDE_DIR}/plugins/cache/${MARKETPLACE_NAME}/${PLUGIN_NAME}" >&2
  exit 1
fi

"$PYTHON314_CMD" "${CACHED_PLUGIN_DIR}/scripts/bootstrap.py"

echo
echo "Installed ${PLUGIN_NAME}@${MARKETPLACE_NAME} for Claude Code."
echo "Cached plugin: ${CACHED_PLUGIN_DIR}"
echo "Restart Claude Code if the plugin does not appear immediately."
