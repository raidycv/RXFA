"""RXFA web integration. No root privileges, service restarts or printer motion."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from storage import data_dir

BASE = Path(__file__).resolve().parent
TAG_OLD = b'<script defer src="/rxfa-launcher.js"></script>'
TAG = b'<script defer src="/rxfa-launcher.js?v=084"></script>'
LEGACY = dict(title='RXFA', href='/rxfa.html', target='_blank', position=96,
             icon='M1 6h7a4 4 0 0 1 1 7.9L12 18H8.5L5 12h3a1.5 1.5 0 0 0 0-3H1zM1 11h3v7H1zM11 6h3.5l3 4 3-4H24l-5 6 5 6h-3.5l-3-4-3 4H11l5-6z')
PREVIOUS = dict(LEGACY, title='Filament Autoloader', target='embed')
ENTRY_063 = dict(PREVIOUS, href='/?rxfa-panel=1', target='_self')
OLD_ENTRY = dict(PREVIOUS, href='/rxfa.html?v=064', target='_self')
ENTRY_070 = dict(OLD_ENTRY, title='Autoloader',href='/rxfa.html?v=070')
ENTRY = dict(ENTRY_070,href='/rxfa.html?v=082')
EMBED = dict(ENTRY, target='embed')
PREVIOUS_TAG = b'<script defer src="/rxfa-embed.js"></script>'
TAG_062 = b'<script defer src="/rxfa-embed.js?v=062"></script>'

OLD = {'rxfa.html': {'9a2724b1caf58a758fcc9994fe5838bb36fad71e1fed7151d5e11e877fe89554',
                     '6cc069453ef0580e5c5db792684947b616dfd4c082f3a655ca0ccaac9a2c8931'},
       'rxfa-launcher.js': {'c8571386027b97b07dc34442672d7b58cb706c5b6581fa59eb4760d7a3f6bcfe'}}

def require(ok, msg):
    if not ok:
        raise SystemExit(msg)

TAG_063 = TAG_062.replace(b'062', b'063')
TAG_064 = TAG_062.replace(b'062', b'064')
TAG_070 = TAG_062.replace(b'062', b'070')
COMPAT = TAG_062.replace(b'062', b'082')

def supports_embed(root):
    # The router and the lazy-loaded iframe page can be in different chunks.
    route = frame = False
    for path in (root/'assets').glob('*.js'):
        if path.is_symlink() or not path.is_file():
            continue
        chunk = path.read_bytes()
        route |= b'/embed/' in chunk
        frame |= b'embed-frame' in chunk
        if route and frame:
            return True
    return False


def plan_ui(root, native, remove, config):
    root = root.resolve()
    idx = root/'index.html'
    require(idx.is_file() and not idx.is_symlink() and root != BASE/'web', 'Check dashboard root '+str(root))
    html = idx.read_bytes()
    require(html.count(b'rxfa-launcher') == html.count(TAG) + html.count(TAG_OLD) <= 1, 'Custom RXFA tag in '+str(idx))
    require(html.count(b'rxfa-embed') == html.count(COMPAT) + html.count(TAG_070) + html.count(TAG_064) + html.count(TAG_063) + html.count(TAG_062) + html.count(PREVIOUS_TAG) <= 1, 'Custom embed tag in '+str(idx))
    new = html.replace(TAG, b'').replace(TAG_OLD, b'').replace(COMPAT, b'').replace(TAG_070, b'').replace(TAG_064, b'').replace(TAG_063, b'').replace(TAG_062, b'').replace(PREVIOUS_TAG, b'')
    embedded = native and not remove and supports_embed(root)
    entry = EMBED if embedded else ENTRY
    use_compat = native and not remove
    if not remove and (not native or use_compat):
        pos = new.lower().rfind(b'</body>')
        require(pos >= 0, 'Missing closing body in '+str(idx))
        new = new[:pos]+(COMPAT if native else TAG)+new[pos:]
    changes = {}
    if native:
        nav = config/'.theme/navi.json'
        require(config.is_dir() and not nav.parent.is_symlink() and not nav.is_symlink(), 'Check config directory and .theme path.')
        raw = nav.read_bytes() if nav.exists() else b'[]'
        entries = json.loads(raw)
        require(isinstance(entries,list) and all(isinstance(i,dict) for i in entries),'Expected a navigation list.')
        matches = [i for i in entries if i.get('href') in (ENTRY['href'],ENTRY_070['href'],ENTRY_063['href'],LEGACY['href']) or i.get('title') in (LEGACY['title'],PREVIOUS['title'],ENTRY['title'])]
        require(not matches or matches in ([ENTRY],[EMBED],[ENTRY_070],[dict(ENTRY_070,target='embed')],[OLD_ENTRY],[dict(OLD_ENTRY,target='embed')],[ENTRY_063],[LEGACY],[PREVIOUS]), 'Custom RXFA navigation detected. Review '+str(nav))
        if (remove and matches) or (not remove and matches != [entry]):
            if remove:
                entries.remove(matches[0])
            elif matches:
                entries[entries.index(matches[0])] = entry
            else:
                entries.append(entry)
            changes[nav] = (json.dumps(entries,ensure_ascii=False,indent=2)+'\n').encode()
    assets = [('rxfa.html',BASE/'web/index.html'),('rxfa-launcher.js',BASE/'launcher.js')]
    if native:
        assets.append(('rxfa-embed.js',BASE/'mainsail-embed.js'))
    for filename,src in assets:
        dest = root/filename
        want = not remove and (filename=='rxfa.html' or not native or (filename=='rxfa-embed.js' and use_compat))
        if dest.is_symlink():
            require(Path(os.readlink(dest))==src, 'Preserving foreign link '+str(dest))
            if want:
                continue
        elif dest.exists():
            require(dest.is_file() and (hashlib.sha256(dest.read_bytes()).hexdigest() in OLD.get(filename, set()) or
                    (not remove and dest.stat().st_size==0) or dest.read_bytes()==src.read_bytes()), 'Preserving modified file '+str(dest))
        elif not want:
            continue
        changes[dest] = src if want else None
    if new != html:
        changes[idx] = new
    return changes

def snapshot(path):
    if path.is_symlink():
        return os.readlink(path)
    return path.read_bytes() if path.exists() else None

def run():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('action',choices=['install','remove'])
    ap.add_argument('--ui',choices=['auto','mainsail','fluidd','voyager-ui'],default='auto')
    ap.add_argument('--root',type=Path)
    ap.add_argument('--config',type=Path,default=Path.home()/'printer_data/config')
    ap.add_argument('--moonraker-config',type=Path,help='Moonraker configuration file (default: <config>/moonraker.conf)')
    ap.add_argument('--no-auto-repair',action='store_true',help='Do not enable the optional Voyager user timer.')
    ap.add_argument('--keep-full-checkout', action='store_true', help='Leave the Git checkout unchanged')
    args=ap.parse_args()
    require(not args.root or args.ui!='auto','Specify --ui when using --root.')
    names=['mainsail','fluidd','voyager-ui'] if args.ui=='auto' else [args.ui]
    if args.action=='install':
        panel=BASE/'web/index.html'
        require(panel.is_file() and panel.stat().st_size>10000 and b'id="homeView"' in panel.read_bytes(),
                'RXFA web build is missing or incomplete. Recover the Git checkout before installation.')
    changes={}
    roots=[]
    voyager_root=None
    for name in names:
        root=args.root or Path.home()/name
        if args.ui=='auto' and not (root/'index.html').is_file():
            continue
        require(root.resolve() not in roots,'Duplicate dashboard root.')
        roots.append(root.resolve())
        if name=='voyager-ui':voyager_root=root.resolve()
        changes.update(plan_ui(root,name=='mainsail',args.action=='remove',args.config))
    require(roots,'No dashboard found. Specify --ui and --root.')
    if changes:
        old={p:snapshot(p) for p in changes}
        backup=Path(tempfile.mkdtemp(prefix='rxfa-backup-',dir=data_dir(args.config, 'backups')))
        print('Backup',backup)
        for i,p in enumerate(changes):
            if isinstance(old[p],bytes):
                saved=backup/(str(i)+'-'+p.name)
                shutil.copy2(p,saved)
                require(saved.read_bytes()==old[p],'Backup mismatch')
        (backup/'paths.json').write_text(json.dumps([str(p) for p in changes]))
        for p,value in changes.items():
            p.parent.mkdir(parents=True,exist_ok=True)
            require(snapshot(p)==old[p],'File changed during setup. Review '+str(p))
            if value is None:
                p.unlink()
                continue
            # Stage a file (not a directory) beside the destination. Moonraker
            # otherwise races to watch a temporary directory as it disappears.
            stage_dir=p.parent
            if p==args.config or args.config in p.parents:
                stage_dir=args.config.parent
            require(stage_dir.stat().st_dev==p.parent.stat().st_dev,'Cannot atomically stage '+str(p)+' outside watched config; check mounts.')
            fd,name=tempfile.mkstemp(prefix='.rxfa-',dir=stage_dir)
            tmp=Path(name)
            try:
                if isinstance(value,Path):
                    os.close(fd)
                    tmp.unlink()
                    tmp.symlink_to(value)
                else:
                    with os.fdopen(fd,'wb') as f:
                        f.write(value)
                        f.flush()
                        os.fsync(f.fileno())
                    tmp.chmod((p.stat().st_mode & 0o777) if p.exists() else 0o644)
                os.replace(tmp,p)
            finally:
                tmp.unlink(missing_ok=True)
    if args.action=='remove' and 'voyager-ui' in names:
        marker=Path.home()/'.config/rxfa/voyager-repair.json'
        if marker.is_file() and not marker.is_symlink():
            try:
                settings=json.loads(marker.read_text())
                if Path(settings['root']).resolve() in roots:
                    marker.unlink()
                    if sys.platform=='linux':
                        try: subprocess.run(['systemctl','--user','disable','--now','rxfa-voyager-repair.timer'],check=False,timeout=10)
                        except (OSError,subprocess.TimeoutExpired): pass
            except (OSError,ValueError,KeyError):
                print('Review the Voyager repair marker manually:',marker)
    print('RXFA',args.action,'complete:',*roots)
    if args.action=='install':
        if args.ui in ('auto','mainsail'):
            print('Mainsail: hard-refresh the original dashboard, not /rxfa.html.')
        print('Refresh the dashboard. Choose Autoloader in Mainsail or Filament Autoloader in Voyager and select Set up Klipper.')
        print('Verify the pins before installing RXFA.cfg and its printer.cfg include.')
    if args.action=='install' and voyager_root and not args.no_auto_repair and sys.platform=='linux':
        try:
            result=subprocess.run([sys.executable,str(BASE/'voyager-repair.py'),'enable','--root',str(voyager_root),'--config',str(args.config)],timeout=30)
            if result.returncode:
                print('Voyager installed. Automatic repair unavailable; rerun setup.py install --ui voyager-ui after future updates.')
        except (OSError,subprocess.TimeoutExpired):
            print('Voyager installed. Automatic repair unavailable; rerun setup.py install --ui voyager-ui after future updates.')
    if args.action=='install':
        moonraker_conf=args.moonraker_config or (args.config/'moonraker.conf')
        if moonraker_conf.is_file():
            try:
                result=subprocess.run([sys.executable,str(BASE/'moonraker.py'),'--config',str(moonraker_conf)],
                                      check=False,timeout=30)
                if result.returncode:
                    print('WARNING: RXFA panel installed, but Moonraker Update Manager registration needs attention.')
                    print('Run: python3',BASE/'moonraker.py','--config',moonraker_conf)
                else:
                    print('Moonraker Update Manager: RXFA registered (or already present).')
                    print('Restart Moonraker while idle to load the new Update Manager entry.')
            except (OSError,subprocess.TimeoutExpired) as exc:
                print('WARNING: RXFA panel installed, but Moonraker registration could not run:',exc)
                print('Run: python3',BASE/'moonraker.py','--config',moonraker_conf)
        else:
            print('Moonraker config not found; skipped automatic Update Manager registration:',moonraker_conf)
            print('If Moonraker uses another path, rerun setup.py install with --moonraker-config /path/to/moonraker.conf')
    if args.action=='install' and not args.keep_full_checkout:
        from printer_checkout import compact
        compact(BASE.parent)
    print('No firmware files changed by this command.')

if __name__=='__main__':
    run()
