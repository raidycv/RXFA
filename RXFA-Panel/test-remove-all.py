import os, shutil, subprocess, sys, tempfile
from pathlib import Path

for dirty in (False, True):
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp).resolve()
        root = home/'RXFA'
        panel = root/'RXFA-Panel'
        config = home/'printer_data/config'
        config.mkdir(parents=True)
        panel.mkdir(parents=True)
        for name in ('remove_all.py','setup.py','storage.py','screen.py','rxfa-screen.conf','rxfa_ks_panel.py','rx-autoloader.png','launcher.js','mainsail-embed.js','web/index.html'):
            (panel/name).parent.mkdir(exist_ok=True)
            shutil.copy2(Path(__file__).parent/name,panel/name)
        def run(*cmd,answer=''):
            subprocess.run(cmd,cwd=home,env=dict(os.environ,HOME=str(home)),input=answer,text=True,check=True,stdout=subprocess.DEVNULL)
        def git(*args):
            run('git','-C',str(root),*args)
        git('init','-q')
        git('add','.')
        git('-c','user.name=Fixture','-c','user.email=test@example.org','commit','-qm','fixture')
        git('remote','add','origin','https://github.com/raidycv/RXFA.git')
        git('update-ref','refs/remotes/origin/main','HEAD')
        if dirty:
            (root/'mine').write_text('keep')
        for directory in ('KlipperScreen/styles/basic/images','KlipperScreen/panels','mainsail'):
            (home/directory).mkdir(parents=True)
        idx=home/'mainsail/index.html'
        idx.write_text('<html><body></body></html>')
        (config/'printer.cfg').write_bytes(b'[include other.cfg]\r\n[include RXFA.cfg]\r\n[printer]\r\n')
        (config/'moonraker.conf').write_text('[update_manager RXFA]\ntype: git_repo\n[server]\nport: 7125\n')
        (config/'RXFA.cfg').write_text('[gcode_macro _AUTOLOADER]\n')
        (config/'KlipperScreen.conf').write_text('[main]\n')
        for name in ('setup.py','screen.py'):
            run(sys.executable,'-B',str(panel/name),'install')
        (config/'RXFA/backups/RXFA-1234567890123.bak').write_text('backup')
        cmd=(sys.executable,'-B',str(panel/'remove_all.py'))
        run(*cmd,answer='\n')
        assert root.exists() and (config/'RXFA.cfg').exists()
        run(*cmd,answer='REMOVE RXFA\n')
        assert not root.exists() and not (config/'RXFA.cfg').exists() and not (config/'RXFA').exists()
        assert (config/'printer.cfg').read_bytes()==b'[include other.cfg]\r\n[printer]\r\n'
        assert (config/'moonraker.conf').read_text()=='[server]\nport: 7125\n'
        assert 'rxfa' not in (config/'KlipperScreen.conf').read_text().lower()
        assert not (home/'KlipperScreen/panels/rxfa.py').is_symlink()
        assert idx.read_text()=='<html><body></body></html>'
        assert bool(list(home.glob('RXFA-local-*/checkout')))==dirty
        root.mkdir()
print('PASS cancellation, complete removal, preservation of local changes and reusable checkout path')
