from screen import configure, BLOCK, SOURCE
from tempfile import TemporaryDirectory
from pathlib import Path
import configparser,json
with TemporaryDirectory() as tmp:
    root=Path(tmp)
    images=root/'styles/base/images'
    images.mkdir(parents=True)
    cfg=root/'KlipperScreen.conf'
    original='[main]\n# test\n#~# saved\n'
    cfg.write_text(original)
    configure(root,cfg)
    configure(root,cfg)
    assert cfg.read_text()==BLOCK+original
    assert (images/'rx-autoloader.png').read_bytes().startswith(b'\x89PNG')
    menu=configparser.ConfigParser()
    menu.read(root/'rxfa-screen.conf')
    actions=[json.loads(v['params'])['script'] for v in menu.values() if 'params' in v]
    assert len(actions)==14 and 'AUTOLOADER_ABORT' in actions and all('RXFA_JOG MM='+str(sign*n) in actions for sign in (1,-1) for n in (5,10,20,50,100))
    configure(root,cfg,True)
    assert cfg.read_text()==original and not list(images.iterdir())
    (images/'rx-autoloader.png').write_text('other')
    try: configure(root,cfg)
    except SystemExit: pass
    else: raise AssertionError('overwrote unrelated logo')
    assert cfg.read_text()==original
print('PASS KlipperScreen menu')
