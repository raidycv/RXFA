import os
from pathlib import Path
import subprocess
import tempfile
import sys

with tempfile.TemporaryDirectory() as d:
    home=Path(d).resolve()
    data=home/'printer_data/config'
    data.mkdir(parents=True)
    conf=data/'moonraker.conf'
    printer=data/'printer.cfg'
    printer.write_text('[printer]\n')
    repo=home/'RXFA'
    panel=repo/'RXFA-Panel'
    panel.mkdir(parents=True)
    def git(*args):
        return subprocess.check_output(['git','-C',str(repo),*args],text=True).strip()
    git('init','-q')
    git('symbolic-ref','HEAD','refs/heads/main')
    git('remote','add','origin','https://github.com/raidycv/RXFA.git')
    git('-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false','commit','-qm','baseline','--allow-empty')
    (panel/'storage.py').write_text(Path('storage.py').read_text())
    script=panel/'moonraker.py'
    script.write_text(Path('moonraker.py').read_text().replace('8c928ee8e46718ec5add27d2360513fd1c3d682c',git('rev-parse','HEAD')))
    def run(success=True):
        r=subprocess.run([sys.executable,str(script)],env=dict(os.environ,HOME=str(home)),capture_output=True,text=True)
        assert (r.returncode==0)==success,r.stdout+r.stderr
    before=b'[server]\r\n[include extras.conf]\r\n'
    conf.write_bytes(before)
    (data/'extras.conf').write_text('[update_manager]\n')
    run()
    result=conf.read_bytes()
    assert result.startswith(before) and result.count(b'[update_manager RXFA]')==1 and b'[update_manager]' not in result
    assert git('tag')=='v0.6.1'
    run()
    assert conf.read_bytes()==result and [p.read_bytes() for p in (data/'RXFA/backups').glob('rxfa-moonraker-*/moonraker.conf')]==[before]
    (data/'extras.conf').write_bytes(result.split(before)[1]+b'[update_manager]\n')
    run(False)
    conf.write_bytes(before)
    run()
    assert conf.read_bytes()==before
    (data/'extras.conf').write_text('[update_manager rxfa]\npath: /different\n')
    run(False)
    assert conf.read_bytes()==before
    (data/'extras.conf').write_text('')
    run()
    assert conf.read_text().count('[update_manager]')==1
    assert printer.read_text()=='[printer]\n'
    print('PASS registration, local version, backups, repeat install, includes, conflict handling, printer.cfg untouched')
