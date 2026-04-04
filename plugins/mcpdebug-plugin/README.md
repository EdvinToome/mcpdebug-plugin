# MCP Debug Plugin

Python-managed Codex plugin for runtime debugging through a single `mcp-debugger` MCP server.

## What It Supports

- Python debugging through `debugpy`
- Node.js and TypeScript debugging through `mcp-debugger`
- PHP debugging through a vendored PHP adapter that uses `vscode-php-debug`

PHP debugging requires Xdebug to be installed and enabled for the PHP CLI runtime.

## Install In Codex

```bash
curl -fsSL https://raw.githubusercontent.com/EdvinToome/mcpdebug-plugin/main/install.sh | bash
```

This install step:

- prompts for the Codex install paths and `python3.14`
- clones or updates the repo locally
- symlinks the plugin into `~/plugins/mcpdebug-plugin`
- registers it in `~/.agents/plugins/marketplace.json`
- runs the plugin bootstrap with `python3.14`

## Install In Claude Code

```bash
curl -fsSL https://raw.githubusercontent.com/EdvinToome/mcpdebug-plugin/main/install-claude.sh | bash
```

The Claude installer uses the repo’s marketplace at [marketplace.json](/Users/edvintoome/Work/mcpdebug-plugin/.claude-plugin/marketplace.json), installs `mcpdebug-plugin@edvin-toome-plugins` with `--scope user`, and then bootstraps the cached plugin copy under `~/.claude/plugins/cache/...`.

Claude-specific files:

- [marketplace.json](/Users/edvintoome/Work/mcpdebug-plugin/.claude-plugin/marketplace.json)
- [plugin.json](/Users/edvintoome/Work/mcpdebug-plugin/plugins/mcpdebug-plugin/.claude-plugin/plugin.json)
- [.claude.mcp.json](/Users/edvintoome/Work/mcpdebug-plugin/plugins/mcpdebug-plugin/.claude.mcp.json)

If the plugin is already registered and you only want to rebuild the runtime, run:

```bash
cd /Users/edvintoome/Work/mcpdebug-plugin/plugins/mcpdebug-plugin
python3.14 ./scripts/bootstrap.py
```

Bootstrap:

- creates a plugin-local Python 3.14 virtualenv
- installs `debugpy` into that virtualenv
- builds the vendored `mcp-debugger` workspace
- builds the vendored `vscode-php-debug` bridge

## How Codex Starts It

The plugin registers one MCP server in [`.mcp.json`](./.mcp.json):

- `mcp-debugger`

Codex launches it through [`scripts/launch_mcp_debugger.py`](./scripts/launch_mcp_debugger.py), which sets:

- `PYTHON_PATH` to the plugin-managed Python runtime
- `DEBUGMCP_PHP_DEBUG_ADAPTER` to the built PHP DAP bridge

## Testing

Use the fixtures in `/Users/edvintoome/Work/mcpdebug-plugin/debugger-fixtures`:

- `sample_debug.py`
- `sample_debug.js`
- `sample_debug.php`

You can also ask Codex to:

- diagnose a Python bug with the plugin
- review Node changes with runtime inspection
- verify whether PHP debugging is blocked by missing Xdebug

## Publish Notes

Do not publish local runtime artifacts from `.runtime/`.

This plugin intentionally vendors upstream sources under `vendor/`:

- `debugmcp/mcp-debugger`
- `xdebug/vscode-php-debug`

If you prefer a smaller distribution, switch to a bootstrap flow that fetches those dependencies instead of shipping them in-repo.
