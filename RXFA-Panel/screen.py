"""Install the optional KlipperScreen menu without modifying its source."""
import argparse
import os
import shutil
import tempfile
from pathlib import Path
from storage import data_dir

SOURCE = Path(__file__).resolve().parent
LEGACY_BLOCK = '# RXFA menu (managed)\n[include rxfa-screen.conf]\n# End RXFA menu\n'
BLOCK = LEGACY_BLOCK.replace('[include rxfa-screen.conf]', '[include RXFA/rxfa-screen.conf]')

def configure(root, config, remove=False):
    if not config.parent.is_dir() or not (root/'styles').is_dir() or not (root/'panels').is_dir():
        raise SystemExit('Check --root and --config paths.')
    if config.is_symlink():
        raise SystemExit('Use --config with the real path to your configuration.')
    old = config.read_bytes().decode() if config.exists() else ''
    clean = old.replace(BLOCK, '').replace(LEGACY_BLOCK, '')
    if old.count(BLOCK)+old.count(LEGACY_BLOCK)>1 or 'rxfa-screen.conf' in clean or ' rxfa]' in clean.lower():
        raise SystemExit('Review existing RXFA menu entries first.')
    macros=config.parent/'RXFA.cfg'
    if not remove:
        content = macros.read_text() if macros.exists() else ''
        missing = [name for name in ('_AUTOLOADER','RXFA_UNLOAD_FILAMENT','AUTOLOADER_ABORT') if '[gcode_macro '+name+']' not in content]
        if '[gcode_macro RXFA_LOAD_FILAMENT]' not in content and '[gcode_macro Long_LOAD_FILAMENT]' not in content:
            missing.append('RXFA_LOAD_FILAMENT')
        if missing:
            print('WARNING: Missing '+', '.join(missing)+' in RXFA.cfg. Upgrade using Macros & pins while idle.')
    legacy = config.parent/'rxfa-screen.conf'
    support = config.parent/'RXFA'
    if support.is_symlink() or (support.exists() and not support.is_dir()):
        raise SystemExit('Preserving existing path '+str(support))
    files = [(support/'rxfa-screen.conf',SOURCE/'rxfa-screen.conf'), (root/'panels/rxfa.py',SOURCE/'rxfa_ks_panel.py')]
    images = sorted(p for p in (root/'styles').glob('*/images') if p.is_dir())
    if not images and not remove:
        raise SystemExit('No KlipperScreen icon directories found.')
    files += [(p/'rx-autoloader.png',SOURCE/'rx-autoloader.png') for p in images]
    for dest,src in files:
        if (dest.exists() or dest.is_symlink()) and not (dest.is_symlink() and dest.resolve()==src):
            raise SystemExit('Preserving existing file '+str(dest))
    if legacy.exists() or legacy.is_symlink():
        if not (legacy.is_symlink() and legacy.resolve()==SOURCE/'rxfa-screen.conf'):
            raise SystemExit('Preserving existing file '+str(legacy))
    if not remove:
        data_dir(config.parent)
        for dest,src in files:
            if not dest.is_symlink():
                dest.symlink_to(src)
    new = clean if remove else BLOCK+clean
    if new != old:
        if config.parent.stat().st_dev != config.parent.parent.stat().st_dev:
            raise SystemExit('Cannot atomically stage outside watched config; check mounts.')
        backup_dir = data_dir(config.parent, 'backups')
        if config.exists():
            with tempfile.NamedTemporaryFile(dir=backup_dir,prefix='KlipperScreen-',suffix='.bak',delete=False) as bak:
                bak.write(old.encode())
                print('Backup',bak.name)
            if Path(bak.name).read_bytes()!=old.encode():
                raise SystemExit('Backup verification failed. No config written.')
        candidate = None
        try:
            with tempfile.NamedTemporaryFile(dir=config.parent.parent,prefix='.rxfa-',delete=False) as f:
                candidate = Path(f.name)
                f.write(new.encode())
            if config.exists():
                shutil.copymode(config,candidate)
            else:
                candidate.chmod(0o644)
            current = config.read_bytes() if config.exists() else b''
            if config.is_symlink() or current!=old.encode():
                raise SystemExit('Config changed during setup. Review before retrying.')
            os.replace(candidate,config)
            if config.read_bytes()!=new.encode():
                raise SystemExit('Config verification failed; preserving old menu link.')
        finally:
            if candidate:
                candidate.unlink(missing_ok=True)
    if legacy.is_symlink():
        legacy.unlink()
    if remove:
        for dest,_ in files:
            if dest.is_symlink():
                dest.unlink()
    print('Restart KlipperScreen to refresh its menu.')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['install','remove'])
    parser.add_argument('--root',type=Path,default=Path.home()/'KlipperScreen')
    parser.add_argument('--config',type=Path,default=Path.home()/'printer_data/config/KlipperScreen.conf')
    parser.add_argument('--keep-full-checkout', action='store_true', help='Leave the Git checkout unchanged')
    args=parser.parse_args()
    configure(args.root.expanduser(),args.config.expanduser(),args.action=='remove')
    if args.action=='install' and not args.keep_full_checkout:
        from printer_checkout import compact
        compact(SOURCE.parent)
