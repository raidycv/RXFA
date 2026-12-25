from pathlib import Path
from tempfile import TemporaryDirectory
from storage import organize, data_dir
with TemporaryDirectory() as d:
    root=Path(d)
    active=root/'RXFA.cfg'
    active.write_text('active configuration')
    legacy=root/'RXFA-1798195885892.bak'
    legacy.write_text('backup')
    generic=root/'printer-1798195885892.bak'
    generic.write_text('unidentified')
    collision=root/'RXFA-1798199571829.bak'
    collision.write_text('original')
    link=root/'RXFA-1798172758793.bak'
    link.symlink_to(active)
    dest=data_dir(root,'backups')
    (dest/collision.name).write_text('existing')
    organize(root)
    organize(root)
    assert (dest/legacy.name).read_text()=='backup' and not legacy.exists()
    assert collision.read_text()=='original' and (dest/collision.name).read_text()=='existing'
    assert generic.read_text()=='unidentified' and active.read_text()=='active configuration'
    assert link.is_symlink()
with TemporaryDirectory() as d:
    root=Path(d)
    (root/'RXFA').symlink_to(root)
    try: data_dir(root,'backups')
    except SystemExit: pass
    else: raise AssertionError('followed existing symlink')
print('PASS isolated backup migration, collision handling, active config and unrelated backup preservation')
