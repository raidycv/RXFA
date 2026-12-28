"""Exercise real Git operations in disposable clones without network access."""
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from printer_checkout import ASSETS, KEEP, compact

with TemporaryDirectory() as tmp:
    root = Path(tmp).resolve()
    def git(*args):
        return subprocess.check_output(['git', '-C', str(root), *args], text=True).strip()

    git('init', '-q')
    git('symbolic-ref', 'HEAD', 'refs/heads/main')
    git('remote', 'add', 'origin', 'https://github.com/raidycv/RXFA.git')
    for name in ASSETS + KEEP:
        (root/name).mkdir()
        (root/name/'example').write_text('original')
    (root/'.gitignore').write_text('*.local\n')
    git('add', '.')
    git('-c', 'user.name=test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'fixture')
    head = git('rev-parse', 'HEAD')
    (root/'CAD/example').write_text('edited')
    (root/'Media/personal.local').write_text('ignored')
    (root/'STL/personal').write_text('custom')
    git('add', 'CAD')
    compact(root)
    assert (root/'Assembly/example').exists()
    git('reset', '-q', 'HEAD', '--', 'CAD')
    compact(root)
    assert (root/'CAD/example').read_text() == 'edited'
    assert (root/'Media/personal.local').read_text() == 'ignored'
    assert (root/'STL/personal').read_text() == 'custom'
    assert not (root/'Assembly').exists()
    git('restore', 'CAD/example')
    (root/'Media/personal.local').unlink()
    (root/'STL/personal').unlink()
    compact(root)
    assert (root/'CAD/example').exists()
    git('sparse-checkout', 'disable')
    compact(root)
    compact(root)
    assert set(git('sparse-checkout', 'list').splitlines()) == set(KEEP)
    assert not any((root/name).exists() for name in ASSETS)
    assert all((root/name/'example').exists() for name in KEEP)
    assert not git('status', '--porcelain') and head == git('rev-parse', 'HEAD')
    git('sparse-checkout', 'disable')
    assert all((root/name/'example').exists() for name in ASSETS)
    print('PASS legacy checkout, local data, repeated install, and restore')
