# Uninstall the RXFA panel

If installed, run `python3 ~/RXFA/RXFA-Panel/screen.py remove` and restart KlipperScreen before deleting RXFA.

Wait for the printer to be idle. Exit maintenance, then close the panel. These steps remove the browser interface. Your Klipper settings and automatic filament loading stay active.

## Remove the panel

Run from the installed checkout while idle. For a ZIP install, run `python3 setup.py remove` from the original extracted directory.

```bash
python3 ~/RXFA/RXFA-Panel/setup.py remove
```

Use the same `--ui`, `--root` and `--config` options if you supplied them at installation. To remove only the Voyager link, append `--ui voyager-ui`. Refresh your dashboard. Remove the optional `[update_manager RXFA]` section from moonraker.conf and restart Moonraker when idle if retiring the checkout.

For a legacy v0.5 installation, [download v0.5](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.5.zip) and run `python3 uninstall.py "$HOME/mainsail"` from its extracted panel folder.

## Roll back the Klipper configuration

If you also want to undo firmware changes, compare your current configuration with your pre-install backup. Restore your previous RXFA.cfg and any related include or macro changes together. For complete removal, remove the RXFA include and any calls to RXFA macros, including _AUTOLOADER_CHECK_RESUME, before restarting Klipper while idle. Check for wildcard includes. Keep backups outside included folders. The RXFA/backups directory is retained after uninstall.

[Back to RXFA](https://github.com/raidycv/RXFA) · [Panel installation](README.md)
