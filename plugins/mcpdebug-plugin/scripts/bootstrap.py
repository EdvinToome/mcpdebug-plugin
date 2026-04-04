from __future__ import annotations

import os
import subprocess
import shutil
import venv

from common import (
    MCP_DEBUGGER_CLI,
    MCP_DEBUGGER_ROOT,
    PHP_DAP_ENTRY,
    PHP_DEBUG_ROOT,
    VENV_DIR,
    VENV_PYTHON,
    ensure_runtime_dirs,
    environment_report,
    npm_exec_pnpm_args,
    require_python_314,
    run,
    write_environment_report,
)


def pnpm_env() -> dict[str, str]:
    env = dict(os.environ)
    env["CI"] = "true"
    return env


def ensure_venv() -> None:
    venv_config = VENV_DIR / "pyvenv.cfg"
    if VENV_DIR.exists() and VENV_PYTHON.exists() and venv_config.exists():
        return
    if VENV_DIR.exists():
        shutil.rmtree(VENV_DIR)
    builder = venv.EnvBuilder(with_pip=True)
    builder.create(VENV_DIR)


def install_python_runtime_tools() -> None:
    run([str(VENV_PYTHON), "-m", "pip", "install", "--upgrade", "pip", "debugpy"])


def build_php_debug_adapter() -> None:
    run(["npm", "ci"], cwd=PHP_DEBUG_ROOT)
    run(["npm", "run", "build"], cwd=PHP_DEBUG_ROOT)


def build_mcp_debugger() -> None:
    env = pnpm_env()
    run(npm_exec_pnpm_args("install", "--ignore-scripts"), cwd=MCP_DEBUGGER_ROOT, env=env)
    package_builds = [
        "@debugmcp/shared",
        "@debugmcp/adapter-mock",
        "@debugmcp/adapter-python",
        "@debugmcp/adapter-javascript",
        "@debugmcp/adapter-php",
        "@debugmcp/adapter-rust",
        "@debugmcp/adapter-go",
        "@debugmcp/adapter-java",
        "@debugmcp/adapter-dotnet",
    ]
    for package_name in package_builds:
        run(npm_exec_pnpm_args("--filter", package_name, "run", "build"), cwd=MCP_DEBUGGER_ROOT, env=env)
    run(
        npm_exec_pnpm_args("--filter", "@debugmcp/adapter-javascript", "run", "build:adapter"),
        cwd=MCP_DEBUGGER_ROOT,
        env=env,
    )
    run(npm_exec_pnpm_args("exec", "tsc", "-b", "-f", "tsconfig.src.json"), cwd=MCP_DEBUGGER_ROOT, env=env)
    run(["node", "scripts/copy-proxy-files.cjs"], cwd=MCP_DEBUGGER_ROOT)
    run(npm_exec_pnpm_args("--filter", "@debugmcp/mcp-debugger", "run", "build"), cwd=MCP_DEBUGGER_ROOT, env=env)


def main() -> None:
    require_python_314()
    ensure_venv()
    install_python_runtime_tools()
    ensure_runtime_dirs()
    build_php_debug_adapter()
    build_mcp_debugger()
    report_path = write_environment_report()
    report = environment_report()
    print(f"environment report: {report_path}")
    print(report)
    if not MCP_DEBUGGER_CLI.exists():
        raise SystemExit("mcp-debugger CLI was not built.")
    if not PHP_DAP_ENTRY.exists():
        raise SystemExit("vscode-php-debug did not produce out/phpDebug.js.")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        raise SystemExit(exc.returncode) from exc
