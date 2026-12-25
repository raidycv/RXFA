"""Optional, user-owned Voyager sidebar repair timer. Never calls printer APIs."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import time

BASE = Path(__file__).resolve().parent
NAME = "rxfa-voyager-repair"
MARK = "# Managed by RXFA Voyager repair\n"


def locations(home):
    config = home / ".config"
    return config / "rxfa" / "voyager-repair.json", config / "systemd/user"


def run_setup(root, config):
    subprocess.run([sys.executable, str(BASE / "setup.py"), "install", "--ui", "voyager-ui",
                    "--root", str(root), "--config", str(config), "--no-auto-repair"], check=True)


def needs_repair(root):
    """Check managed links/tag; never mistake a foreign regular file for ours."""
    idx = root / "index.html"
    if not idx.is_file() or idx.is_symlink():
        return False
    html = idx.read_bytes()
    if b"</body>" not in html.lower():
        return False
    return (b'/rxfa-launcher.js' not in html
            or not (root / "rxfa.html").exists()
            or not (root / "rxfa-launcher.js").exists())


def check(root, config, now=None):
    # A web update may remove and recreate its entire root. Wait for both
    # directory and index to settle before making an atomic backed-up repair.
    now = time.time() if now is None else now
    try:
        if not needs_repair(root):
            return False
        if now - max(root.stat().st_mtime, (root / "index.html").stat().st_mtime) < 60:
            return False
    except FileNotFoundError:
        return False
    run_setup(root, config)
    return True


def unit_text(script):
    # systemd ExecStart quoting, including specifier and environment expansion.
    def quote(s):
        s = str(s)
        if any(c in s for c in "\r\n\0"):
            raise ValueError("Invalid executable path")
        return '"' + s.replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%").replace("$", "$$") + '"'
    command = " ".join(map(quote, (sys.executable, script, "check")))
    service = MARK + "[Unit]\nDescription=Restore RXFA after Voyager UI updates\n[Service]\nType=oneshot\nExecStart=" + command + "\n"
    timer = MARK + "[Unit]\nDescription=Check RXFA Voyager integration\n[Timer]\nOnStartupSec=2min\nOnUnitInactiveSec=2min\nAccuracySec=15s\n[Install]\nWantedBy=timers.target\n"
    return service, timer


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=["repair", "enable", "disable", "check"])
    p.add_argument("--root", type=Path, default=Path.home() / "voyager-ui")
    p.add_argument("--config", type=Path, default=Path.home() / "printer_data/config")
    args = p.parse_args()
    marker, units = locations(Path.home())
    service, timer = (units / (NAME + ext) for ext in (".service", ".timer"))
    root, config = args.root.expanduser().resolve(), args.config.expanduser().resolve()
    if args.action == "repair":
        run_setup(root, config)
        return
    if args.action == "check":
        if not marker.is_file() or marker.is_symlink():
            return
        settings = json.loads(marker.read_text())
        check(Path(settings["root"]), Path(settings["config"]))
        return
    if args.action == "disable":
        if marker.is_file() and not marker.is_symlink():
            marker.unlink()
        subprocess.run(["systemctl", "--user", "disable", "--now", NAME + ".timer"], check=False)
        print("Automatic repair disabled. Use setup.py remove to remove the panel.")
        return
    if sys.platform != "linux":
        raise SystemExit("The optional timer requires Linux with systemd user services.")
    # Do not overwrite a user's existing systemd unit or marker.
    texts = unit_text(Path(__file__).resolve())
    for path, content in zip((service, timer), texts):
        if path.is_symlink() or path.exists() and path.read_text() != content:
            raise SystemExit("Preserving existing unit: " + str(path))
    settings = {"root": str(root), "config": str(config)}
    if marker.is_symlink() or marker.exists() and json.loads(marker.read_text()) != settings:
        raise SystemExit("Disable the previous repair timer before changing paths.")
    run_setup(root, config)
    units.mkdir(parents=True, exist_ok=True)
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.write_text(json.dumps(settings) + "\n")
    for path, content in zip((service, timer), texts):
        if not path.exists():
            with path.open("x") as f:
                f.write(content)
    try:
        subprocess.run(["systemctl", "--user", "daemon-reload"], check=True)
        subprocess.run(["systemctl", "--user", "enable", "--now", NAME + ".timer"], check=True)
    except (OSError, subprocess.CalledProcessError):
        marker.unlink(missing_ok=True)
        raise SystemExit("Panel repaired, but user timer unavailable. Run the repair command after future updates.")
    print("Voyager repair timer enabled. No printer services restarted.")


if __name__ == "__main__":
    main()
