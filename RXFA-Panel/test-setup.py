"""Run against disposable dashboard roots. Never contact a printer."""
import json
import runpy
import os
from pathlib import Path
import subprocess
import sys
import tempfile

with tempfile.TemporaryDirectory() as d:
    home=Path(d).resolve()
    cfg=home/'printer_data/config'
    theme=cfg/'.theme'
    theme.mkdir(parents=True)
    nav=theme/'navi.json'
    other={'title':'Wobblescope','href':'/wobblescope/','target':'_blank'}
    legacy=runpy.run_path('setup.py')['LEGACY']
    nav.write_text(json.dumps([other,legacy]))
    main=home/'mainsail'
    voyager=home/'voyager-ui'
    fluidd=home/'fluidd'
    sample='<html><body><main>Demo</main></body></html>'
    for root in [main, voyager, fluidd]:
        root.mkdir()
        (root/'index.html').write_text(sample)
    def run(*args,success=True):
        r=subprocess.run([sys.executable,'setup.py',*args],env=dict(os.environ,HOME=str(home)),capture_output=True,text=True)
        assert (r.returncode==0)==success,r.stdout+r.stderr
    (main/'index.html').write_text(sample.replace('</body>','<script defer src="/rxfa-launcher.js"></script></body>'))
    (main/'rxfa.html').write_bytes(Path('web/index.html').read_bytes())
    run('install')
    assert any((cfg/'RXFA/backups').glob('rxfa-backup-*'))
    run('install')
    assert (main/'index.html').read_text().count('rxfa-embed.js')==1
    assert (main/'rxfa-embed.js').is_symlink()
    nav.write_text(json.dumps([other,runpy.run_path('setup.py')['LEGACY']]))
    (main/'index.html').write_text((main/'index.html').read_text().replace('?v=063','?v=062'))
    run('install')
    assert json.loads(nav.read_text())==[other,runpy.run_path('setup.py')['ENTRY']]
    assert (main/'index.html').read_text().count('rxfa-embed.js?v=082')==1
    nav.write_text(json.dumps([other,runpy.run_path('setup.py')['ENTRY_063']]))
    (main/'index.html').write_text((main/'index.html').read_text().replace('?v=082','?v=063'))
    run('install')
    assert json.loads(nav.read_text())[1]==runpy.run_path('setup.py')['ENTRY']
    (main/'assets').mkdir()
    (main/'assets/app.js').write_text('"/embed/"')
    (main/'assets/page.js').write_text('"embed-frame"')
    run('install')
    assert (main/'rxfa-embed.js').is_symlink()
    assert 'rxfa-embed.js' in (main/'index.html').read_text()
    assert json.loads(nav.read_text())[1]==runpy.run_path('setup.py')['EMBED']
    run('install')
    (main/'assets/page.js').unlink()
    run('install')
    nav.write_text(json.dumps([other,runpy.run_path('setup.py')['PREVIOUS']]))
    (main/'index.html').write_text((main/'index.html').read_text().replace('?v=082',''))
    run('install')
    assert (main/'rxfa-embed.js').is_symlink()
    assert (main/'index.html').read_text().count('rxfa-embed.js?v=082')==1
    assert not (main/'rxfa-launcher.js').exists()
    assert all((root/'rxfa.html').resolve()==Path('web/index.html').resolve() for root in [main,voyager,fluidd])
    items=json.loads(nav.read_text())
    assert len(items)==2 and items[0]==other and items[1]['target']=='_self' and items[1]['href']=='/rxfa.html?v=082' and items[1]['title']=='Autoloader'
    for root in [voyager,fluidd]:
        assert (root/'index.html').read_text().count('rxfa-launcher.js')==1
    run('remove')
    assert json.loads(nav.read_text())==[other]
    for root in [main, voyager, fluidd]:
        assert (root/'index.html').read_text()==sample and not (root/'rxfa.html').exists()
    (main/'rxfa.html').write_bytes(b'')
    run('install','--ui','mainsail')
    assert (main/'rxfa.html').is_symlink() and (main/'rxfa.html').stat().st_size>10000
    run('remove','--ui','mainsail')
    (main/'rxfa.html').write_text('custom')
    run('install',success=False)
    assert (main/'rxfa.html').read_text()=='custom'
    run('install','--ui','voyager-ui')
    assert (voyager/'rxfa.html').exists() and not (fluidd/'rxfa.html').exists()
    print('PASS isolated Mainsail, Voyager UI, Fluidd, migration, rerun, uninstall and preservation')
