# Moonraker updates

Use the Git installation in [Installation](README.md#installation). For a ZIP install, keep the original folder until you remove its web links, then install from Git.

### Moonraker Update Manager

Register RXFA once on the printer host.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/moonraker.py
```

When idle, restart **Moonraker**. In Mainsail, refresh **Machine → Update Manager → RXFA**. 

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

## Upgrade an existing checkout

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

If Moonraker reports a shallow repository from an earlier install, run `git -C ~/RXFA fetch --unshallow` once. Remove the RXFA update section before deleting the checkout.

[Moonraker reference](https://moonraker.readthedocs.io/en/latest/configuration/#update_manager)
