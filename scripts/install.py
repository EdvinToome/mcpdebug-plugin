from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parent.parent
PLUGIN_NAME = "mcpdebug-plugin"
PLUGIN_ROOT = REPO_ROOT / "plugins" / PLUGIN_NAME
DEFAULT_PLUGINS_DIR = Path.home() / "plugins"
DEFAULT_MARKETPLACE_PATH = Path.home() / ".agents" / "plugins" / "marketplace.json"
DEFAULT_MARKETPLACE_NAME = "edvin-custom-plugins"
DEFAULT_MARKETPLACE_DISPLAY_NAME = "Edvin Custom Plugins"
DEFAULT_PYTHON314 = "python3.14"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Install mcpdebug-plugin into Codex.")
    parser.add_argument("--plugins-dir", default=str(DEFAULT_PLUGINS_DIR))
    parser.add_argument("--marketplace-path", default=str(DEFAULT_MARKETPLACE_PATH))
    parser.add_argument("--marketplace-name", default=DEFAULT_MARKETPLACE_NAME)
    parser.add_argument("--marketplace-display-name", default=DEFAULT_MARKETPLACE_DISPLAY_NAME)
    parser.add_argument("--python3.14", dest="python314", default=DEFAULT_PYTHON314)
    parser.add_argument("--non-interactive", action="store_true")
    return parser.parse_args()


def prompt(label: str, default: str, *, interactive: bool) -> str:
    if not interactive:
        return default
    value = input(f"{label} [{default}]: ").strip()
    return value or default


def build_plugin_entry() -> dict[str, object]:
    return {
        "name": PLUGIN_NAME,
        "source": {
            "source": "local",
            "path": f"./plugins/{PLUGIN_NAME}",
        },
        "policy": {
            "installation": "AVAILABLE",
            "authentication": "ON_INSTALL",
        },
        "category": "Productivity",
    }


def ensure_plugin_link(plugins_dir: Path) -> Path:
    plugin_link = plugins_dir / PLUGIN_NAME
    plugin_link.parent.mkdir(parents=True, exist_ok=True)
    if plugin_link.is_symlink() and plugin_link.resolve() == PLUGIN_ROOT:
        return plugin_link
    if plugin_link.exists():
        raise SystemExit(f"{plugin_link} already exists and is not this plugin.")
    plugin_link.symlink_to(PLUGIN_ROOT)
    return plugin_link


def load_marketplace(path: Path, marketplace_name: str, marketplace_display_name: str) -> dict[str, object]:
    if not path.exists():
        return {
            "name": marketplace_name,
            "interface": {"displayName": marketplace_display_name},
            "plugins": [],
        }
    marketplace = json.loads(path.read_text())
    if "name" not in marketplace:
        marketplace["name"] = marketplace_name
    interface = marketplace.setdefault("interface", {})
    if "displayName" not in interface:
        interface["displayName"] = marketplace_display_name
    return marketplace


def write_marketplace(
    path: Path,
    marketplace_name: str,
    marketplace_display_name: str,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    marketplace = load_marketplace(path, marketplace_name, marketplace_display_name)
    plugins = marketplace["plugins"]
    plugin_entry = build_plugin_entry()
    existing = next((index for index, plugin in enumerate(plugins) if plugin["name"] == PLUGIN_NAME), None)
    if existing is None:
        plugins.append(plugin_entry)
    else:
        plugins[existing] = plugin_entry
    path.write_text(json.dumps(marketplace, indent=2) + "\n")


def find_python314(python314: str) -> str:
    if Path(python314).exists():
        return python314
    resolved = shutil.which(python314)
    if resolved:
        return resolved
    raise SystemExit("python3.14 is required to install this plugin.")


def run_bootstrap(python314: str) -> None:
    subprocess.run([python314, str(PLUGIN_ROOT / "scripts" / "bootstrap.py")], check=True)


def main() -> None:
    args = parse_args()
    interactive = sys.stdin.isatty() and not args.non_interactive

    plugins_dir = Path(prompt("Codex plugins directory", args.plugins_dir, interactive=interactive)).expanduser()
    marketplace_path = Path(
        prompt("Codex marketplace path", args.marketplace_path, interactive=interactive)
    ).expanduser()
    marketplace_name = prompt("Marketplace id", args.marketplace_name, interactive=interactive)
    marketplace_display_name = prompt(
        "Marketplace display name",
        args.marketplace_display_name,
        interactive=interactive,
    )
    python314 = find_python314(prompt("python3.14 command", args.python314, interactive=interactive))

    plugin_link = ensure_plugin_link(plugins_dir)
    write_marketplace(
        marketplace_path,
        marketplace_name=marketplace_name,
        marketplace_display_name=marketplace_display_name,
    )
    run_bootstrap(python314)

    print(f"registered plugin in {marketplace_path}")
    print(f"linked plugin at {plugin_link}")
    print("bootstrap completed")


if __name__ == "__main__":
    main()
