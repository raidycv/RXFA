# Uninstall the RXFA panel

Wait for the printer to be idle. Exit maintenance, then close the panel. These steps remove the browser interface. Your Klipper settings and automatic filament loading stay active.

**[Download the v0.5 package](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.5.zip)** and extract it if you no longer have the original folder. Run the commands from the extracted RXFA-Panel folder on the printer host.

## Remove the panel

Use the same web root you used for installation. For Mainsail, a common example is

```sh
python3 uninstall.py "$HOME/mainsail"
```

For Fluidd, a common example is

```sh
python3 uninstall.py "$HOME/fluidd"
```

Choose only the matching directory. The script backs up the dashboard and matching panel files in your home directory. It removes the RXFA sidebar entry and standalone page. It stops if the panel or launcher has been customized. Refresh the dashboard and check that its normal controls still work.

## Remove only the sidebar entry

To keep the standalone page, use this command instead, substituting your actual web root.

```sh
python3 dashboard.py remove "$HOME/mainsail"
```

## Roll back the Klipper configuration

If you also want to undo firmware changes, compare your current configuration with your pre-install backup. Restore your previous RXFA.cfg and any related include or macro changes together. For complete removal, remove the RXFA include and any calls to RXFA macros, including _AUTOLOADER_CHECK_RESUME, before restarting Klipper while idle. Check for wildcard includes. Keep backups outside included folders.

[Back to RXFA](https://github.com/raidycv/RXFA) · [Panel installation](README.md)
