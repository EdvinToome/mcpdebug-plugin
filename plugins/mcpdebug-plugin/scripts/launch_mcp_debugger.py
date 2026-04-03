from __future__ import annotations

import os
import subprocess

from common import MCP_DEBUGGER_CLI, launcher_env, require_python_314


def main() -> None:
    require_python_314()
    if not MCP_DEBUGGER_CLI.exists():
        raise SystemExit(
            "mcp-debugger is not built. Run python3.14 ./plugins/mcpdebug-plugin/scripts/bootstrap.py first."
        )

    env = launcher_env()
    cmd = ["node", str(MCP_DEBUGGER_CLI), "stdio"]
    os.execvpe(cmd[0], cmd, env)


if __name__ == "__main__":
    main()
