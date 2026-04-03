from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path


PLUGIN_ROOT = Path(__file__).resolve().parent.parent
RUNTIME_ROOT = PLUGIN_ROOT / ".runtime"
VENV_DIR = RUNTIME_ROOT / "py314"
VENV_PYTHON = VENV_DIR / "bin" / "python"
MCP_DEBUGGER_ROOT = PLUGIN_ROOT / "vendor" / "mcp-debugger"
PHP_DEBUG_ROOT = PLUGIN_ROOT / "vendor" / "vscode-php-debug"
MCP_DEBUGGER_CLI = MCP_DEBUGGER_ROOT / "packages" / "mcp-debugger" / "dist" / "cli.mjs"
PHP_DAP_ENTRY = PHP_DEBUG_ROOT / "out" / "phpDebug.js"

MCP_DEBUGGER_REF = "v0.20.0@87f4ac23026ca96ef52fd8073f0f78b7cbfecd4c"
PHP_DEBUG_REF = "v1.40.0@f54ec47e825a28cf1479343c12a6964e5b1bcfb7"
PNPM_VERSION = "10.18.3"


def require_python_314() -> None:
    if sys.version_info[:2] != (3, 14):
        raise SystemExit("python3.14 is required for this plugin bootstrap.")


def ensure_runtime_dirs() -> None:
    RUNTIME_ROOT.mkdir(parents=True, exist_ok=True)


def run(cmd: list[str], cwd: Path | None = None, env: dict[str, str] | None = None) -> None:
    subprocess.run(cmd, cwd=cwd, env=env, check=True)


def capture(cmd: list[str], cwd: Path | None = None) -> str:
    return subprocess.run(
        cmd,
        cwd=cwd,
        check=True,
        text=True,
        capture_output=True,
    ).stdout.strip()


def find_command(name: str) -> str | None:
    return shutil.which(name)


def npm_exec_pnpm_args(*args: str) -> list[str]:
    return ["npm", "exec", "--yes", f"pnpm@{PNPM_VERSION}", "--", *args]


def environment_report() -> dict[str, object]:
    php_modules = ""
    php_path = find_command("php")
    if php_path:
        try:
            php_modules = capture(["php", "-m"])
        except subprocess.CalledProcessError:
            php_modules = ""

    return {
        "python": sys.executable,
        "plugin_python": str(VENV_PYTHON),
        "node": find_command("node"),
        "npm": find_command("npm"),
        "npx": find_command("npx"),
        "php": php_path,
        "xdebug_loaded": "xdebug" in php_modules.splitlines(),
        "mcp_debugger_ref": MCP_DEBUGGER_REF,
        "php_debug_ref": PHP_DEBUG_REF,
    }


def write_environment_report() -> Path:
    ensure_runtime_dirs()
    report_path = RUNTIME_ROOT / "environment.json"
    report_path.write_text(json.dumps(environment_report(), indent=2) + "\n")
    return report_path


def launcher_env() -> dict[str, str]:
    env = os.environ.copy()
    env["DEBUGMCP_PLUGIN_ROOT"] = str(PLUGIN_ROOT)
    env["DEBUGMCP_PHP_DEBUG_ADAPTER"] = str(PHP_DAP_ENTRY)
    env["PYTHON_PATH"] = str(VENV_PYTHON)
    return env
