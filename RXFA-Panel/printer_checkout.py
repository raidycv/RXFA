"""Convert legacy RXFA printer clones to the same checkout as fresh installs."""
from pathlib import Path
import os
import subprocess

ASSETS = ('Assembly', 'CAD', 'Downloads', 'Hardware', 'Media', 'STL', 'docs')
KEEP = ('Klipper', 'RXFA-Panel')


def compact(root):
    # Never target an enclosing repository, linked worktree, or unpacked ZIP.
    root = root.resolve()
    if not (root/'.git').is_dir() or (root/'.git').is_symlink():
        return
    if any(key in os.environ for key in ('GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE')):
        return

    def git(*args):
        return subprocess.check_output(['git', '-C', str(root), *args],
                                       stderr=subprocess.PIPE, timeout=120).strip()

    try:
        if Path(os.fsdecode(git('rev-parse', '--show-toplevel'))).resolve() != root:
            return
        origin = git('remote', 'get-url', 'origin').lower().rstrip(b'/')
        if origin.endswith(b'.git'):
            origin = origin[:-4]
        if origin not in (b'https://github.com/raidycv/rxfa', b'git@github.com:raidycv/rxfa'):
            return
        if git('rev-parse', '--abbrev-ref', 'HEAD') != b'main':
            return
        # Preserve custom sparse selections, including users' design checkouts.
        if git('config', '--bool', '--default=false', 'core.sparseCheckout') == b'true':
            return
        dirs = set(os.fsdecode(git('ls-tree', '-d', '--name-only', 'HEAD')).splitlines())
        if not set(KEEP) <= dirs or dirs - set(KEEP + ASSETS):
            return
        if git('diff', '--cached', '--name-only'):
            print('RXFA cleanup skipped because there are staged changes.')
            return
        # Git may remove ignored files when shrinking a checkout. Keep the
        # entire affected directory, even for ignored or untracked content.
        protected = []
        for name in ASSETS:
            if name not in dirs:
                continue
            if ((root/name).is_symlink() or
                    git('status', '--porcelain', '--ignored', '--untracked-files=all', '--', name)):
                protected.append(name)
        if protected:
            print('RXFA retained folders containing local files or edits:', ', '.join(protected))
        if not (dirs - set(KEEP) - set(protected)):
            return
        git('sparse-checkout', 'set', '--cone', *KEEP, *protected)
        print('RXFA printer checkout enabled. Git history and local configuration retained.')
    except (OSError, subprocess.SubprocessError) as error:
        print('RXFA installed. Could not finish optional checkout cleanup. Check Git status:', error)
