"""Install the optional KlipperScreen menu without modifying its source."""
import argparse
import os
import shutil
import tempfile
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
BLOCK = '# RXFA menu (managed)\n[include rxfa-screen.conf]\n# End RXFA menu\n'

def configure(root, config, remove=False):
    if not config.parent.is_dir() or not (root/'styles').is_dir() or not (root/'panels').is_dir():
        raise SystemExit('Check --root and --config paths.')
    if config.is_symlink():
        raise SystemExit('Use --config with the real path to your configuration.')
    old = config.read_bytes().decode() if config.exists() else ''
    clean = old.replace(BLOCK, '')
    if old.count(BLOCK)>1 or 'rxfa-screen.conf' in clean or ' rxfa]' in clean.lower():
        raise SystemExit('Review existing RXFA menu entries first.')
    macros=config.parent/'RXFA.cfg'
    if not remove:
        content = macros.read_text() if macros.exists() else ''
        missing = [name for name in ('_AUTOLOADER','RXFA_UNLOAD_FILAMENT','AUTOLOADER_ABORT','RXFA_JOG') if '[gcode_macro '+name+']' not in content]
        if '[gcode_macro RXFA_LOAD_FILAMENT]' not in content and '[gcode_macro Long_LOAD_FILAMENT]' not in content:
            missing.append('RXFA_LOAD_FILAMENT')
        if missing:
            print('WARNING: Missing '+', '.join(missing)+' in RXFA.cfg. Upgrade using Macros & pins while idle.')
    files = [(config.parent/'rxfa-screen.conf',SOURCE/'rxfa-screen.conf'), (root/'panels/rxfa.py',SOURCE/'rxfa_ks_panel.py')]
    images = sorted(p for p in (root/'styles').glob('*/images') if p.is_dir())
    if not images and not remove:
        raise SystemExit('No KlipperScreen icon directories found.')
    files += [(p/'rx-autoloader.png',SOURCE/'rx-autoloader.png') for p in images]
    for dest,src in files:
        if (dest.exists() or dest.is_symlink()) and not (dest.is_symlink() and dest.resolve()==src):
            raise SystemExit('Preserving existing file '+str(dest))
    if not remove:
        for dest,src in files:
            if not dest.is_symlink():
                dest.symlink_to(src)
    new = clean if remove else BLOCK+clean
    if new != old:
        with tempfile.NamedTemporaryFile(dir=config.parent,delete=False) as f:
            f.write(new.encode())
        if config.exists():
            shutil.copymode(config,f.name)
            with tempfile.NamedTemporaryFile(dir=config.parent,prefix='KlipperScreen-',suffix='.bak',delete=False) as bak:
                bak.write(old.encode())
                print('Backup',bak.name)
        os.replace(f.name,config)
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
    args=parser.parse_args()
    configure(args.root.expanduser(),args.config.expanduser(),args.action=='remove')
