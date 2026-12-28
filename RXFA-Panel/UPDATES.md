# Moonraker updates

Use the Git installation in [Installation](README.md#installation). For a ZIP install, keep the original folder until you remove its web links, then install from Git.

### Moonraker Update Manager

New installations automatically register the RXFA checkout in `moonraker.conf` by running `moonraker.py` from the panel installer. The script backs up the configuration, adds `[update_manager RXFA]` only when it is missing, and leaves an existing valid entry unchanged. After installation, restart **Moonraker** while idle, then refresh **Machine → Update Manager → RXFA** in Mainsail.

For a manual repair or a nonstandard Moonraker config path:

```bash
python3 ~/RXFA/RXFA-Panel/moonraker.py --config /path/to/moonraker.conf
```

For a standard upgrade, simply run `python3 ~/RXFA/RXFA-Panel/setup.py install`; the installer checks the Update Manager registration again. 

The script backs up the configuration before adding the RXFA entry. It checks existing includes and leaves printer.cfg and RXFA.cfg untouched. For a different Moonraker instance, append `--config /path/to/moonraker.conf` to the Python command.

If the checkout has no reachable version tag, the script marks the published v0.6.1 commit locally. It never pushes a tag. For missing history on a shallow clone, run `git -C ~/RXFA fetch --unshallow` and retry.

Use GitHub to publish changes to `main`. Mainsail pulls those changes to this printer when you select **Update**. Refresh the panel after updating.

## Manual configuration

Add this section once to `~/printer_data/config/moonraker.conf`. Use your actual RXFA checkout path if different.

```ini
[update_manager RXFA]
type: git_repo
path: ~/RXFA
origin: https://github.com/raidycv/RXFA.git
primary_branch: main
channel: dev
is_system_service: False
```

Make sure the main `[update_manager]` section is enabled. Restart Moonraker while idle. Check **Machine → Update Manager → RXFA**.

The panel files link to the checkout. Refresh the browser after updating. If a dashboard update removes the links, run `python3 ~/RXFA/RXFA-Panel/setup.py install` again. A Git update does not replace your installed printer configuration.

## Reduce an existing full clone

The lightweight install command applies to new installations. Running sparse-checkout inside an existing full clone does **not** remove the large Git objects already downloaded, so it will not reclaim the original 142 MB. To replace a clean full clone with a partial clone, first check for local changes:

```bash
git -C ~/RXFA status --short
```

If the output is empty and you do not need local-only files, move the old checkout aside and clone the printer-only folders again:

```bash
cd ~ &&
mv RXFA RXFA-full-backup &&
git clone --filter=blob:none --sparse https://github.com/raidycv/RXFA.git &&
cd RXFA &&
git sparse-checkout set RXFA-Panel Klipper &&
python3 RXFA-Panel/setup.py install
```

The checkout path remains `~/RXFA`, so the Moonraker Update Manager path and RXFA integration paths remain unchanged. Verify the dashboard, KlipperScreen (if installed), and Moonraker Update Manager before deleting `~/RXFA-full-backup`. Keep it until everything works; it contains the old full repository and local files. Do not run this migration during a print.

## Upgrade an existing checkout

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

If Moonraker reports a shallow repository from an earlier install, run `git -C ~/RXFA fetch --unshallow` once. Remove the RXFA update section before deleting the checkout.

[Moonraker reference](https://moonraker.readthedocs.io/en/latest/configuration/#update_manager)

## Recover an interrupted update or blank RXFA page

If Moonraker shows RXFA as dirty after an update and RXFA opens to a blank page, open a printer SSH shell. Wait until the printer is idle before doing maintenance. The following saves local checkout changes in a Git stash, pulls the published source, checks the web file and reinstalls the dashboard integration. It does not edit printer.cfg, RXFA.cfg or restart Klipper.

```bash
cd ~/RXFA &&
git stash push --include-untracked -m "RXFA before web recovery" &&
git pull --ff-only &&
test -z "$(git status --porcelain)" &&
test -s RXFA-Panel/web/index.html &&
python3 RXFA-Panel/setup.py install
```

The installer refuses an incomplete web build and backs up an empty legacy web file before replacing it. If a command fails, stop and review its output. The saved changes stay available in `git stash list`; do not automatically pop the stash onto the repaired site. After setup, hard-refresh Mainsail and select Autoloader.

After a manual Git repair, refresh **Update Manager** to clear its previous dirty status. Check `git -C ~/RXFA status --short` if the warning persists.

Recent installers stage temporary files instead of temporary directories in `.theme` to avoid transient Moonraker inotify watch warnings.


## Voyager sidebar after a Voyager update

Voyager updates replace its static web files, including the RXFA launcher tag.
The printer macros are not installed inside Voyager. Restore the sidebar from
an SSH shell without restarting Klipper:

```bash
python3 ~/RXFA/RXFA-Panel/setup.py install --ui voyager-ui
```

New Voyager installations automatically attempt to enable RXFA’s user-owned repair timer (Linux systemd user manager required). Existing installations can enable it explicitly:

```bash
python3 ~/RXFA/RXFA-Panel/voyager-repair.py enable
```

Use `setup.py install --ui voyager-ui --no-auto-repair` to opt out of enabling the timer. This repairs immediately, then checks every two minutes, waiting until the
frontend files have settled for at least one minute. It uses the same backed-up
installer, never contacts Moonraker or sends printer commands. It runs only
while the user's systemd manager is available. If unavailable, use the manual
command above. Use `--root /path/to/voyager` and `--config /path/to/config`
for a nonstandard installation. Disable with `voyager-repair.py disable`;
removing Voyager integration through setup.py also removes the repair marker.
Refresh Voyager after restoration.

## Automatic RXFA.cfg migration

After updating, open or refresh the installed RXFA panel. Keep it visible while the printer is idle. The live panel checks recognized older API 5 configurations on this printer, verifies a backup in RXFA/backups, updates RXFA.cfg and checks the saved file. It leaves printer.cfg unchanged. Printing, a paused job or an active RXFA cycle defers migration. The panel requests an idle Klipper restart when the nozzle target is zero. Check the panel message if a restart is deferred.

Custom macro changes, unrecognized files, distance-only setups and conflicting pins are excluded from automatic migration. Review these separately. The update manager alone does not access printer files.

## Storage on older installs

Moonraker pulls new code without running the installer. On a legacy full clone, run this once while the printer is idle.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

For a KlipperScreen-only installation use `python3 RXFA-Panel/screen.py install` for the last step. Reuse any custom installation paths.

Both installers automatically enable Git sparse checkout on a standard full RXFA main checkout. Git keeps Klipper, RXFA-Panel (including KlipperScreen), root files and .git. Future normal pulls respect this selection. Clean copies of Assembly, CAD, Downloads, Hardware, Media, STL and docs leave the working tree. A folder with edits, ignored files or personal files stays in the selection. Staged changes prevent conversion. Existing sparse checkouts and ZIP installs are left alone.

Add `--keep-full-checkout` to the install command to opt out. To restore the full working tree later, run `git -C ~/RXFA sparse-checkout disable`. Git history still occupies space on older clones. This does not shrink previously downloaded Git objects or change the public project files.
