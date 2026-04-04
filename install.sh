#!/usr/bin/env bash
set -euo pipefail

DEFAULT_REPO_URL="https://github.com/EdvinToome/mcpdebug-plugin.git"
DEFAULT_REF="main"
DEFAULT_CHECKOUT_DIR="${HOME}/.codex/local-src/mcpdebug-plugin"
DEFAULT_PLUGINS_DIR="${HOME}/plugins"
DEFAULT_MARKETPLACE_PATH="${HOME}/.agents/plugins/marketplace.json"
DEFAULT_MARKETPLACE_NAME="edvin-custom-plugins"
DEFAULT_MARKETPLACE_DISPLAY_NAME="Edvin Custom Plugins"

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

REPO_URL="${MCPDEBUG_REPO_URL:-$(prompt "Git repository URL" "$DEFAULT_REPO_URL")}"
REF="${MCPDEBUG_REF:-$(prompt "Git ref" "$DEFAULT_REF")}"
CHECKOUT_DIR="${MCPDEBUG_CHECKOUT_DIR:-$(prompt "Checkout directory" "$DEFAULT_CHECKOUT_DIR")}"
PLUGINS_DIR="${MCPDEBUG_PLUGINS_DIR:-$(prompt "Codex plugins directory" "$DEFAULT_PLUGINS_DIR")}"
MARKETPLACE_PATH="${MCPDEBUG_MARKETPLACE_PATH:-$(prompt "Codex marketplace path" "$DEFAULT_MARKETPLACE_PATH")}"
MARKETPLACE_NAME="${MCPDEBUG_MARKETPLACE_NAME:-$(prompt "Marketplace id" "$DEFAULT_MARKETPLACE_NAME")}"
MARKETPLACE_DISPLAY_NAME="${MCPDEBUG_MARKETPLACE_DISPLAY_NAME:-$(prompt "Marketplace display name" "$DEFAULT_MARKETPLACE_DISPLAY_NAME")}"
PYTHON314_CMD="${MCPDEBUG_PYTHON314:-$(prompt "python3.14 command" "python3.14")}"

require_command git
require_command python3
require_command "$PYTHON314_CMD"

mkdir -p "$(dirname "$CHECKOUT_DIR")"

if [ -d "$CHECKOUT_DIR/.git" ]; then
  git -C "$CHECKOUT_DIR" fetch --tags origin
  git -C "$CHECKOUT_DIR" checkout "$REF"
  if git -C "$CHECKOUT_DIR" rev-parse --verify "origin/$REF" >/dev/null 2>&1; then
    git -C "$CHECKOUT_DIR" pull --ff-only origin "$REF"
  fi
else
  git clone --branch "$REF" "$REPO_URL" "$CHECKOUT_DIR"
fi

python3 "$CHECKOUT_DIR/scripts/install.py" \
  --plugins-dir "$PLUGINS_DIR" \
  --marketplace-path "$MARKETPLACE_PATH" \
  --marketplace-name "$MARKETPLACE_NAME" \
  --marketplace-display-name "$MARKETPLACE_DISPLAY_NAME" \
  --python3.14 "$PYTHON314_CMD" \
  --non-interactive

echo
echo "Installed mcpdebug-plugin."
echo "Restart Codex if the plugin list does not update immediately."
