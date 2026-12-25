"""Keep RXFA-generated support files and backups under the config root."""
import argparse
import os
import re
from pathlib import Path

def data_dir(config, subdir=None):
    config = Path(config)
    if not config.is_dir() or config.is_symlink():
        raise SystemExit('Use the real printer config directory.')
    root = config / 'RXFA'
    for folder in (root, root / subdir) if subdir else (root,):
        if folder.is_symlink() or (folder.exists() and not folder.is_dir()):
            raise SystemExit('Preserving existing path ' + str(folder))
        folder.mkdir(exist_ok=True)
    return root / subdir if subdir else root

def organize(config):
    """Move clearly identified old RXFA backups, never active or generic cfg files."""
    config = Path(config)
    dest = data_dir(config, 'backups')
    for source in sorted(config.iterdir()):
        if not re.fullmatch(r'RXFA-\d{13}\.bak', source.name) or source.is_symlink() or not source.is_file():
            continue
        target = dest / source.name
        # A hard link is atomic and fails if a destination already exists.
        # The original is removed only after verifying the same file identity.
        try:
            os.link(source, target, follow_symlinks=False)
        except FileExistsError:
            print('Keeping existing backup and source:', source)
            continue
        except OSError as error:
            print('Could not move', source, error)
            continue
        if source.is_symlink() or not source.samefile(target):
            print('File changed; keeping both paths:', source)
            continue
        source.unlink()
        print('Moved', source.name, 'to', target)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', type=Path, default=Path.home()/'printer_data/config')
    organize(parser.parse_args().config.expanduser())
