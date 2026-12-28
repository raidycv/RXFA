"""Interactive teardown for the standard RXFA Git installation."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
import setup
import screen

HOME = Path.home()
ROOT = HOME / 'RXFA'
CFG = HOME / 'printer_data/config'
SUPPORT = CFG / 'RXFA'
BACKUPS = SUPPORT / 'backups'
KS = HOME / 'KlipperScreen'
INCLUDE = re.compile(rb'^[ \t]*\[include[ \t]+(?:\./)?RXFA\.cfg\][ \t]*(?:[#;][^\r\n]*)?\r?\n?$', re.I)
MANAGER = re.compile(rb'^[ \t]*\[update_manager[ \t]+RXFA\][ \t]*(?:[#;].*)?$', re.I)


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def clean_config(raw, moon=False):
    lines = []
    skip = False
    for line in raw.splitlines(keepends=True):
        if not moon and INCLUDE.fullmatch(line):
            continue
        if moon and line.lstrip().startswith(b'['):
            skip = bool(MANAGER.fullmatch(line.strip()))
        if not skip or line.lstrip().startswith((b'#', b';')):
            lines.append(line)
    return b''.join(lines)


def clean_checkout():
    def git(*args):
        return subprocess.check_output(['git', '-C', str(ROOT), *args]).strip()
    require((ROOT/'.git').is_dir() and not (ROOT/'.git').is_symlink()
            and git('remote', 'get-url', 'origin').lower().rstrip(b'/') in
            (b'https://github.com/raidycv/rxfa.git', b'https://github.com/raidycv/rxfa'),
            'Expected a standard raidycv/RXFA checkout.')
    return (not git('status', '--porcelain', '--untracked-files=all', '--ignored')
            and not git('rev-list', '--max-count=1', '--all', '--not', '--remotes=origin')
            and git('rev-parse', 'HEAD') == git('rev-parse', 'origin/main')
            and not git('stash', 'list') and len(git('worktree', 'list').splitlines()) == 1)


def backup_files():
    require(not SUPPORT.is_symlink() and not BACKUPS.is_symlink(), 'Refusing linked backup paths.')
    for path in CFG.glob('RXFA-*.bak'):
        if re.fullmatch(r'RXFA-\d{13}\.bak', path.name) and not path.is_symlink() and path.is_file():
            yield path
    if not BACKUPS.is_dir():
        return
    for path in BACKUPS.iterdir():
        if path.is_symlink():
            continue
        if path.is_file() and re.fullmatch(r'(?:(?:RXFA(?:-cut)?|printer|extruder)-\d{13}|KlipperScreen-[\w-]+)\.bak', path.name):
            yield path
        if path.is_dir() and re.fullmatch(r'rxfa-(backup|moonraker)-[\w-]+', path.name):
            for item in path.iterdir():
                if item.is_file() and not item.is_symlink() and re.fullmatch(r'paths\.json|moonraker\.conf|\d+-(?:index\.html|navi\.json|rxfa\.html|rxfa-(?:launcher|embed)\.js)', item.name):
                    yield item


def replace(path, old, new):
    require(not path.is_symlink() and path.read_bytes() == old, 'File changed: '+str(path))
    with tempfile.NamedTemporaryFile(dir=CFG.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(new)
    try:
        shutil.copymode(path, tmp)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def main():
    require(Path(__file__).resolve() == ROOT/'RXFA-Panel/remove_all.py' and not ROOT.is_symlink(),
            'Run the standard installer checkout at ~/RXFA.')
    require(CFG.is_dir() and not CFG.is_symlink() and (CFG/'printer.cfg').is_file(), 'Check printer_data/config.')
    pristine = clean_checkout()
    edits = {}
    for name in ('printer.cfg', 'moonraker.conf', 'RXFA.cfg', 'KlipperScreen.conf'):
        path = CFG/name
        require(not path.is_symlink(), 'Review linked config: '+str(path))
        if not path.exists():
            continue
        old = path.read_bytes()
        if name == 'RXFA.cfg':
            require(b'[gcode_macro _AUTOLOADER]' in old, 'Unrecognized RXFA.cfg. Review manually.')
            edits[path] = (old, None)
        elif name == 'KlipperScreen.conf':
            new = old.replace(screen.BLOCK.encode(), b'').replace(screen.LEGACY_BLOCK.encode(), b'')
            require(b'rxfa-screen.conf' not in new, 'Review custom KlipperScreen include.')
            if new != old:
                edits[path] = (old, new)
        else:
            new = clean_config(old, name == 'moonraker.conf')
            if old != new:
                edits[path] = (old, new)
    backups = list(backup_files())
    links = [SUPPORT/'rxfa-screen.conf', CFG/'rxfa-screen.conf', KS/'panels/rxfa.py']
    links.extend((KS/'styles').glob('*/images/rx-autoloader.png'))
    targets = {'rxfa-screen.conf':'rxfa-screen.conf', 'rxfa.py':'rxfa_ks_panel.py', 'rx-autoloader.png':'rx-autoloader.png'}
    links = [p for p in links if p.is_symlink() and p.resolve() == ROOT/'RXFA-Panel'/targets[p.name]]
    dashboards = {}
    for ui in ('mainsail', 'fluidd', 'voyager-ui'):
        root = HOME/ui
        if (root/'index.html').is_file():
            dashboards.update(setup.plan_ui(root, ui=='mainsail', True, CFG))
    units = HOME/'.config/systemd/user'
    repair = [units/('rxfa-voyager-repair.'+suffix) for suffix in ('service','timer')]
    repair = [p for p in repair if not p.is_symlink() and p.is_file() and p.read_bytes().startswith(b'# Managed by RXFA Voyager repair')]
    print('Review the following changes. Stop all printing and close RXFA before continuing.')
    for path, (_, new) in edits.items():
        print('Delete' if new is None else 'Edit', path)
    for path in [*dashboards, *links, *backups, *repair]:
        print('Remove RXFA integration or backup:', path)
    print('Delete clean checkout' if pristine else 'Move modified checkout aside', ROOT)
    print('Check custom macros and included files for RXFA calls. No printer services will be restarted.')
    if input('Type REMOVE RXFA to confirm permanent removal: ') != 'REMOVE RXFA':
        print('Cancelled. No changes made.')
        return
    if repair:
        subprocess.run(['systemctl','--user','disable','--now','rxfa-voyager-repair.timer'], check=True)
        for path in repair:
            path.unlink()
    marker = HOME/'.config/rxfa/voyager-repair.json'
    if repair and marker.is_file() and not marker.is_symlink():
        marker.unlink()
    if dashboards:
        subprocess.run([sys.executable,'-B',str(ROOT/'RXFA-Panel/setup.py'),'remove'],check=True)
    for path, (old, new) in edits.items():
        if new is not None:
            replace(path, old, new)
    for path in links:
        if path.is_symlink() and path.resolve() == ROOT/'RXFA-Panel'/targets[path.name]:
            path.unlink()
    rx = CFG/'RXFA.cfg'
    if rx in edits:
        require(not rx.is_symlink() and rx.read_bytes()==edits[rx][0], 'RXFA.cfg changed.')
        rx.unlink()
    for path in list(backup_files()):
        path.unlink()
        if path.parent.parent == BACKUPS and not any(path.parent.iterdir()):
            path.parent.rmdir()
    for path in (BACKUPS, SUPPORT):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    os.chdir(HOME)
    if pristine and clean_checkout():
        shutil.rmtree(ROOT)
    else:
        dest = Path(tempfile.mkdtemp(prefix='RXFA-local-',dir=HOME))/'checkout'
        ROOT.rename(dest)
        print('Local files preserved at', dest)
    print('Removed RXFA. Restart Moonraker, Klipper and KlipperScreen while idle. Refresh the dashboard.')


if __name__ == '__main__':
    main()
