from screen import configure, BLOCK, LEGACY_BLOCK, SOURCE
from tempfile import TemporaryDirectory
from pathlib import Path
import configparser,json
with TemporaryDirectory() as tmp:
    root=Path(tmp)
    images=root/'styles/base/images'
    images.mkdir(parents=True)
    (root/'panels').mkdir()
    cfg=root/'KlipperScreen.conf'
    original='[main]\n# test\n#~# saved\n'
    cfg.write_text(LEGACY_BLOCK+original)
    (root/'rxfa-screen.conf').symlink_to(SOURCE/'rxfa-screen.conf')
    configure(root,cfg)
    configure(root,cfg)
    assert cfg.read_text()==BLOCK+original
    assert (images/'rx-autoloader.png').read_bytes().startswith(b'\x89PNG')
    menu=configparser.ConfigParser()
    menu.read(root/'RXFA/rxfa-screen.conf')
    assert not (root/'rxfa-screen.conf').exists()
    assert any((root/'RXFA/backups').glob('KlipperScreen-*.bak'))
    assert menu['menu __main rxfa']['panel']=='rxfa' and menu['menu __print rxfa']['panel']=='rxfa'
    assert (root/'panels/rxfa.py').resolve()==SOURCE/'rxfa_ks_panel.py'
    configure(root,cfg,True)
    assert cfg.read_text()==original and not list(images.iterdir()) and not (root/'panels/rxfa.py').exists()
    (images/'rx-autoloader.png').write_text('other')
    try: configure(root,cfg)
    except SystemExit: pass
    else: raise AssertionError('overwrote unrelated logo')
    assert cfg.read_text()==original
print('PASS KlipperScreen menu')
