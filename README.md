# mcpdebug-plugin

Repo-local plugin that manages a pinned local copy of `mcp-debugger` and exposes it as the only debugger MCP for this workspace.

## What it does

- Uses `debugmcp/mcp-debugger` for Python and Node.js.
- Vendors a local `mcp-debugger` fork with a PHP adapter package.
- Uses `xdebug/vscode-php-debug` as the PHP DAP bridge.
- Keeps setup Python-managed through `python3.14` scripts.

## Setup

Run:

```bash
python3.14 ./plugins/mcpdebug-plugin/scripts/bootstrap.py
```

This will:

- create a plugin-local virtualenv under `.runtime/py314`
- build the vendored `vscode-php-debug`
- install and build the vendored `mcp-debugger` workspace
- print environment status for Node, PHP, npm/pnpm, and Xdebug

## MCP entry

The plugin registers one server only:

- `mcp-debugger`

The `.mcp.json` entry launches `scripts/launch_mcp_debugger.py`, which in turn runs the built `mcp-debugger` CLI with the PHP adapter bridge path injected through environment variables.

## PHP support

PHP support depends on:

- a built local copy of `xdebug/vscode-php-debug`
- a local PHP installation
- the Xdebug extension being installed for the PHP binary you want to debug

If Xdebug is missing, the PHP adapter returns setup-required errors instead of falling back to a degraded path.
