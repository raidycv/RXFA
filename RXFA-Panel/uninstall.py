"""Remove a matching panel installation after backing up the affected files."""
import argparse
from pathlib import Path
import subprocess
import sys
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("web_root", type=Path)
args = parser.parse_args()
here = Path(__file__).resolve().parent
root = args.web_root.resolve()
index = root / "index.html"
panel = root / "rxfa.html"
launcher = root / "rxfa-launcher.js"
tag = b'<script defer src="/rxfa-launcher.js"></script>'
if not args.web_root.is_absolute() or not index.is_file() or root == (here / "web").resolve():
    raise SystemExit("Use the absolute path to the dashboard web root.")
if any(p.is_symlink() for p in (index, panel, launcher)):
    raise SystemExit("Refusing symbolic links.")
html = index.read_bytes()
linked = tag in html
if b'rxfa-launcher' in html and (html.count(tag) != 1 or html.count(b'rxfa-launcher') != 1):
    raise SystemExit("Custom launcher entry found. Review the dashboard manually.")
files = {}
for target, source in [(panel, here / "web/index.html"), (launcher, here / "launcher.js")]:
    if target.exists():
        content = target.read_bytes()
        if content != source.read_bytes():
            raise SystemExit("Different version or modified file. Preserving " + str(target))
        files[target] = content
if not files and not linked:
    raise SystemExit("No RXFA panel files found.")
home = Path.home().resolve()
if root == home or root in home.parents:
    raise SystemExit("Backup directory must be outside the web root.")
backup = Path(tempfile.mkdtemp(prefix="rxfa-backup-", dir=home))
print("Backup directory", backup)
for path, content in {index: html, **files}.items():
    copy = backup / path.name
    copy.write_bytes(content)
    if copy.read_bytes() != content or path.read_bytes() != content:
        raise SystemExit("Files changed during backup. Review before retrying.")
if linked:
    subprocess.run([sys.executable, str(here / "dashboard.py"), "remove", str(root)], check=True)
if index.read_bytes() != html.replace(tag, b""):
    raise SystemExit("Dashboard changed. Check the backup before continuing.")
for path, content in files.items():
    if path.exists():
        if path.is_symlink() or path.read_bytes() != content:
            raise SystemExit("File changed. Preserving " + str(path))
        path.unlink()
print("Panel removed. Refresh the dashboard. Klipper configuration unchanged.")
