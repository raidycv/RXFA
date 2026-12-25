"""Register a Git checkout in Moonraker. Run on the printer host while idle."""
import argparse
import glob
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from storage import data_dir

REPO = Path(__file__).resolve().parents[1]
ORIGIN = 'https://github.com/raidycv/RXFA.git'
BASELINE = '8c928ee8e46718ec5add27d2360513fd1c3d682c'

def require(ok, msg):
    if not ok:
        raise SystemExit(msg)

def git(*args):
    return subprocess.check_output(['git', '-C', str(REPO), *args], text=True).strip()

def sections(path, seen):
    path = path.resolve()
    if path in seen:
        return
    seen.add(path)
    current = None
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        header = re.fullmatch(r'\s*\[([^]]+)\]\s*(?:[#;].*)?', line)
        if header:
            name = header.group(1).strip()
            current = {}
            if name.lower().startswith('include '):
                pattern = name.split(None, 1)[1]
                for item in glob.glob(str(path.parent / pattern)):
                    yield from sections(Path(item), seen)
            else:
                yield ' '.join(name.lower().split()), current, path
        elif current is not None:
            pair = re.match(r'\s*(\w+)\s*[:=]\s*(.*?)\s*(?:\s+[#;].*)?$', line)
            if pair:
                current[pair[1].lower()] = pair[2]

def plan(conf):
    require(conf.is_file() and not conf.is_symlink(), 'Specify a regular moonraker.conf with --config /path/to/moonraker.conf')
    original = conf.read_bytes()
    entries = list(sections(conf, set()))
    matches = [(opts,p) for name,opts,p in entries if name=='update_manager rxfa']
    require(len(matches)<=1, 'Duplicate RXFA entries. Review Moonraker configuration.')
    for name,opts,p in entries:
        if name.startswith('update_manager ') and name!='update_manager rxfa' and 'path' in opts:
            require(Path(opts['path']).expanduser().resolve()!=REPO, 'RXFA path already managed by '+name)
    block = ''
    if not any(name=='update_manager' for name,_,_ in entries):
        block += '[update_manager]\n\n'
    if matches:
        opts,p=matches[0]
        require(opts.get('type')=='git_repo' and Path(opts.get('path','/')).expanduser().resolve()==REPO
                and opts.get('origin','').lower().rstrip('/')==ORIGIN.lower().rstrip('/')
                and opts.get('primary_branch')=='main' and opts.get('channel','dev')=='dev'
                and opts.get('is_system_service','').lower() in ('false','no','0','off'),
                'Different RXFA settings in '+str(p)+'. Review them manually. No changes made.')
    else:
        block += ('[update_manager RXFA]\ntype: git_repo\npath: '+str(REPO)+'\norigin: '+ORIGIN+
                  '\nprimary_branch: main\nchannel: dev\nis_system_service: False\n')
    nl = b'\r\n' if b'\r\n' in original else b'\n'
    return original, original + (nl*2 + block.encode().replace(b'\n',nl) if block else b'')

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--config', type=Path, default=Path.home()/'printer_data/config/moonraker.conf')
    conf=ap.parse_args().config
    require((REPO/'.git').exists(), 'Use the Git checkout of RXFA, not a ZIP extraction.')
    require(git('rev-parse','--abbrev-ref','HEAD')=='main','Select the main branch before registration.')
    require(git('remote','get-url','origin').lower().rstrip('/')==ORIGIN.lower().rstrip('/'), 'Check the RXFA origin URL.')
    require(not git('status','--porcelain','--untracked-files=no'), 'Save local Git changes before registration.')
    old,new=plan(conf)
    # Give untagged checkouts a version anchor on the exact published v0.6.1 commit.
    if not any(re.fullmatch(r'v\d+\.\d+\.\d+', t) for t in git('tag','--merged','HEAD').splitlines()):
        require(not git('tag','--list','v0.6.1'), 'Conflicting local tag. Check v0.6.1 before registration.')
        require(subprocess.call(['git','-C',str(REPO),'merge-base','--is-ancestor',BASELINE,'HEAD'],stderr=subprocess.DEVNULL)==0,
                'Missing v0.6.1 history. For a shallow clone run git fetch --unshallow and retry.')
        git('-c','tag.gpgSign=false','tag','v0.6.1',BASELINE)
        print('Added local version tag v0.6.1. Nothing pushed.')
    if old!=new:
        backup=Path(tempfile.mkdtemp(prefix='rxfa-moonraker-',dir=data_dir(conf.parent, 'backups')))/'moonraker.conf'
        shutil.copy2(conf,backup)
        require(backup.read_bytes()==old,'Backup did not match. No configuration written.')
        print('Backup:',backup)
        require(conf.parent.stat().st_dev==conf.parent.parent.stat().st_dev,'Cannot atomically stage outside watched config. Check mounts.')
        with tempfile.TemporaryDirectory(prefix='.rxfa-',dir=conf.parent.parent) as tmp:
            candidate=Path(tmp)/'moonraker.conf'
            candidate.write_bytes(new)
            shutil.copymode(conf,candidate)
            require(candidate.read_bytes()==new and not conf.is_symlink() and conf.read_bytes()==old,'Configuration changed. Retry after review.')
            os.replace(candidate,conf)
        require(conf.read_bytes()==new,'Check the saved file and backup before restarting.')
        print('Registered RXFA in',conf)
    else:
        print('RXFA already registered. Configuration unchanged.')
    print('When idle, restart Moonraker and refresh Machine > Update Manager in Mainsail.')

if __name__=='__main__':
    main()
