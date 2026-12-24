"""RXFA web integration. No root privileges, service restarts or printer motion."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile

BASE = Path(__file__).resolve().parent
TAG = b'<script defer src="/rxfa-launcher.js"></script>'
LEGACY = dict(title='RXFA', href='/rxfa.html', target='_blank', position=96,
             icon='M1 6h7a4 4 0 0 1 1 7.9L12 18H8.5L5 12h3a1.5 1.5 0 0 0 0-3H1zM1 11h3v7H1zM11 6h3.5l3 4 3-4H24l-5 6 5 6h-3.5l-3-4-3 4H11l5-6z')
ENTRY = dict(LEGACY, title='Filament Autoloader', target='embed')
COMPAT = b'<script defer src="/rxfa-embed.js"></script>'

def native_embed(root):
    # Native builds contain both the route and navigation code in their JS bundles.
    route = frame = False
    for folder in ('assets', 'js'):
        for file in (root/folder).glob('*.js'):
            if file.is_file() and not file.is_symlink():
                script = file.read_bytes()
                route = route or b'/embed/' in script
                frame = frame or b'embed-frame' in script
                if route and frame:
                    return True
    return False

OLD = {'rxfa.html': {'9a2724b1caf58a758fcc9994fe5838bb36fad71e1fed7151d5e11e877fe89554',
                     '6cc069453ef0580e5c5db792684947b616dfd4c082f3a655ca0ccaac9a2c8931'},
       'rxfa-launcher.js': {'c8571386027b97b07dc34442672d7b58cb706c5b6581fa59eb4760d7a3f6bcfe'}}

def require(ok, msg):
    if not ok:
        raise SystemExit(msg)

def plan_ui(root, native, remove, config):
    root = root.resolve()
    idx = root/'index.html'
    require(idx.is_file() and not idx.is_symlink() and root != BASE/'web', 'Check dashboard root '+str(root))
    html = idx.read_bytes()
    require(html.count(b'rxfa-launcher') == html.count(TAG) <= 1, 'Custom RXFA tag in '+str(idx))
    require(html.count(b'rxfa-embed') == html.count(COMPAT) <= 1, 'Custom embed tag in '+str(idx))
    new = html.replace(TAG, b'').replace(COMPAT, b'')
    use_compat = native and not remove and not native_embed(root)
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
        matches = [i for i in entries if i.get('href')==ENTRY['href'] or i.get('title') in (LEGACY['title'],ENTRY['title'])]
        require(not matches or matches in ([ENTRY],[LEGACY]), 'Custom RXFA navigation detected. Review '+str(nav))
        if (remove and matches) or (not remove and matches != [ENTRY]):
            if remove:
                entries.remove(matches[0])
            elif matches:
                entries[entries.index(matches[0])] = ENTRY
            else:
                entries.append(ENTRY)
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
                    dest.read_bytes()==src.read_bytes()), 'Preserving modified file '+str(dest))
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
    args=ap.parse_args()
    require(not args.root or args.ui!='auto','Specify --ui when using --root.')
    names=['mainsail','fluidd','voyager-ui'] if args.ui=='auto' else [args.ui]
    changes={}
    roots=[]
    for name in names:
        root=args.root or Path.home()/name
        if args.ui=='auto' and not (root/'index.html').is_file():
            continue
        require(root.resolve() not in roots,'Duplicate dashboard root.')
        roots.append(root.resolve())
        changes.update(plan_ui(root,name=='mainsail',args.action=='remove',args.config))
    require(roots,'No dashboard found. Specify --ui and --root.')
    if changes:
        old={p:snapshot(p) for p in changes}
        backup=Path(tempfile.mkdtemp(prefix='rxfa-backup-',dir=Path.home()))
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
            with tempfile.TemporaryDirectory(dir=p.parent) as d:
                tmp=Path(d)/'asset'
                if isinstance(value,Path):
                    tmp.symlink_to(value)
                else:
                    tmp.write_bytes(value)
                    tmp.chmod((p.stat().st_mode & 0o777) if p.exists() else 0o644)
                os.replace(tmp,p)
    print('RXFA',args.action,'complete:',*roots)
    if args.action=='install':
        print('Refresh the dashboard. Choose Filament Autoloader in the sidebar and select Set up Klipper.')
        print('Verify the pins before installing RXFA.cfg and its printer.cfg include.')
    print('No firmware files changed by this command.')

if __name__=='__main__':
    run()
