"""Optional dashboard integration. Run from the extracted package."""
import argparse, os, re, shutil, tempfile, time
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('action',choices=['install','remove'])
parser.add_argument('root',type=Path)
a=parser.parse_args()
root=a.root.resolve()
here=Path(__file__).resolve().parent
idx=root/'index.html'
launch=root/'rxfa-launcher.js'
panel=root/'rxfa.html'
snippet=b'<script defer src="/rxfa-launcher.js"></script>'
if not a.root.is_absolute() or idx.is_symlink() or not idx.is_file() or root==(here/'web').resolve():
    raise SystemExit('Use the absolute web root of an existing dashboard with a regular index.html.')
raw=idx.read_bytes()
match=re.search(b'</body\\s*>',raw,re.I)
if not match: raise SystemExit('Missing closing body tag.')
if launch.is_symlink() or panel.is_symlink(): raise SystemExit('Refusing symlink targets.')
assets={launch:(here/'launcher.js').read_bytes(),panel:(here/'web/index.html').read_bytes()}
if a.action=='install':
    if b'rxfa-launcher' in raw: raise SystemExit('Launcher already present. No changes.')
    for target,content in assets.items():
        if target.exists() and target.read_bytes()!=content: raise SystemExit('Back up and move existing '+str(target))
    new=raw[:match.start()]+snippet+raw[match.start():]
else:
    if raw.count(snippet)!=1: raise SystemExit('Expected one exact RXFA launcher tag. Nothing changed.')
    new=raw.replace(snippet,b'')
backup=root/('index.html.rxfa-'+str(time.time_ns())+'.bak')
with backup.open('xb') as out: out.write(raw)
if backup.read_bytes()!=raw: raise SystemExit('Backup verification failed.')
print('Backup',backup)
if a.action=='install':
    for target,content in assets.items():
        if not target.exists():
            with target.open('xb') as out: out.write(content)
            target.chmod(0o644)
with tempfile.NamedTemporaryFile(dir=root,delete=False) as f:
    tmp=Path(f.name)
    f.write(new)
try:
    shutil.copymode(idx,tmp)
    if idx.read_bytes()!=raw: raise SystemExit('Dashboard changed. Retry after review.')
    os.replace(tmp,idx)
finally:
    if tmp.exists(): tmp.unlink()
if a.action=='remove' and launch.exists() and launch.read_bytes()==assets[launch]: launch.unlink()
print('Launcher',a.action,'complete. Refresh the dashboard. /rxfa.html remains available.')
