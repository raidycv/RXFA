# Moonraker updates

Use the Git installation in [Installation](README.md#installation). For a ZIP install, keep the original folder until you remove its web links, then install from Git.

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
