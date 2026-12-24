# RXFA Control Panel · v0.6.7 beta

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.6.7.zip) · [Uninstall the panel](UNINSTALL.md) · [Download RXFA](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip) · [Download API 5 configuration](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[Board and socket presets](BOARDS.md) · [Pin setup](PINS.md) · [Reuse an existing filament switch](PINS.md#reuse-a-toolhead-switch)

## Installation

### Mainsail · Voyager UI · Fluidd

SSH into the printer host. For a new install, run

```bash
cd ~ &&
git clone https://github.com/raidycv/RXFA.git &&
python3 RXFA/RXFA-Panel/setup.py install
```

Already have `~/RXFA`? Upgrade instead.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

Refresh the dashboard and open **Filament Autoloader → Set up Klipper**. Verify the printer address and pins, check the wiring box, then select **Install RXFA.cfg + include**. Review both files and restart Klipper when idle with the mechanism clear. The installed panel reads Moonraker automatically. Check the hostname and sensor readings before moving filament.

[Voyager UI](README.md#voyager-ui) · [Klipper setup](PINS.md) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](UNINSTALL.md)

### Moonraker Update Manager

Register RXFA once on the printer host.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/moonraker.py
```

When idle, restart **Moonraker**. In Mainsail, refresh **Machine → Update Manager → RXFA**. [Setup details](UPDATES.md)

### Voyager UI

[Install Voyager UI](https://github.com/ozancs/voyager-ui#install) first if needed. The setup command detects `~/mainsail`, `~/voyager-ui` and `~/fluidd` on the same host. To install only on Voyager, run

```bash
python3 ~/RXFA/RXFA-Panel/setup.py install --ui voyager-ui
```

Open **Filament Autoloader** from the menu or floating button, or visit `http://<printer-ip>:1977/rxfa.html` using your Voyager port. For a different instance add `--root "$HOME/voyager-ui-printer_2_data"` with the actual dashboard folder. Always verify the Moonraker address. RXFA uses the host and port serving the page, even when a different printer is selected inside a dashboard.

### Mainsail

Select **Filament Autoloader** in the Mainsail sidebar. The installer uses the built-in embed route when it detects support in Mainsail’s assets. Older builds use a sidebar script. The installer updates only the RXFA entry in `~/printer_data/config/.theme/navi.json`. Keep the checkout in place.

**Migrating a sidebar installed before 0.6.4?** After updating in Moonraker, run the following once to migrate the sidebar.

```bash
python3 ~/RXFA/RXFA-Panel/setup.py install --ui mainsail
```

Hard-refresh the original Mainsail dashboard. If the panel opens on its own, select **← Back** beside the RX logo to return to the dashboard. If a Mainsail update replaces its index, rerun the command above.

Specify `--ui mainsail --root "$HOME/mainsail" --config "$HOME/printer_data/config"` to override the paths. For Fluidd use `--ui fluidd`.

Run as the dashboard owner. Keep the checkout in place. The dashboard web server needs read access to the linked files and same-origin Moonraker routes for /printer/ and /server/. Do not weaken access controls. If you use the ZIP, run `python3 setup.py install` from the extracted folder and keep that folder.

### If controls are locked

**Set up Klipper** works before the RXFA macros are loaded. It reads the files for review, backs up existing files on approval, writes RXFA.cfg and adds `[include RXFA.cfg]` to printer.cfg when needed. Existing matching includes are preserved. No firmware changes happen until you confirm the wiring. If Klipper is already in error, resolve the console error first. Verify the firmware prerequisites, driver current, servo limits and RESUME integration in [Pin setup](PINS.md). A restart can move the servo.

## Getting started with 0.6

Open **web/index.html** to try Calibration, Maintenance and Diagnostics offline. Only an offline file opens in demo mode. A printer-hosted panel stays locked if live status is unavailable. For the calibration demo, enter maintenance, toggle entry to Clear, toggle the toolhead twice, then follow the checks. A staged demo load needs Simulate heat and Finish load. Demo values and diagnostics stay separate from live data.

**Hardware testing is pending.** The web interface alone cannot add firmware controls. Review the included **examples/RXFA.cfg** against your actual wiring, driver settings, endstop polarity and servo limits. The panel checks for API 5. Older configurations can use the original controls but cannot use manual service or firmware counters. Pin setup preserves existing macros when editing a previously installed configuration.

For a stock v0.4 configuration, run the following from the package folder on a local copy. The converter preserves the hardware section and tuning. It refuses customized operating macros and existing output files.

~~~sh
python3 upgrade.py /path/to/your/RXFA.cfg RXFA-review.cfg
~~~

Compare the result with your original before installing. Keep a backup outside Klipper include directories. Install only one RXFA configuration. Restart Klipper manually with the printer idle and verify the switches. For a custom macro set, manually compare **v04.cfg** and **examples/RXFA.cfg**. Neither file contains your personal wiring.

### Maintenance and calibration

Do not start a print from another interface while servicing. The firmware suspends automatic insertion during maintenance and exits after 90 seconds without a service command. Exit explicitly before loading or printing. Insertion can trigger loading again after timeout. A direction test with both switches clear is for an empty path only. With the inlet occupied, the nozzle must permit extrusion. Jogging is blocked when the toolhead switch is occupied. Use the normal unload procedure then.

Stop jog prevents subsequent commands. Each command is at most 5 mm. For immediate shutdown use your printer emergency stop. Verify servo movement visually if there is no grip switch. The wizard uses your physical distance measurement. Live changes must be saved and Klipper restarted before the test cycle. The calibration test may purge hot filament.

### Settings and diagnostics

Back up values downloads the 21 tunables and Hot load as JSON. Original .cfg downloads the unmodified source if available. Restore values accepts the JSON or a compatible RXFA.cfg or .bak and transfers only tunables. Review highlighted changes before saving. Pins and executable macros stay in the destination file. Factory defaults also stages values for review. A live save first makes a verified full-file backup. Restore a complete hardware configuration separately from a trusted original using your printer file manager.

Live totals come from the running Klipper session and reset on restart. Completed macro sequences do not prove physical filament delivery. Feeder travel sums commanded lengths including retries and may overestimate distance after an early endstop. Average duration is browser-observed elapsed time including waits. Error history holds the latest 30 recorded issues in this browser. Demo scenario changes can simulate failures.

Run the regression suite from this folder with Node 20 or newer.

~~~sh
for test in test*.cjs; do node "$test" || exit 1; done
~~~

[Settings and safe saving](SETTINGS.md) · Open Settings to select Hot load and tune 21 values. Use the included example for offline editing practice.

Open **web/index.html** in a browser to use the offline demo. Select Load filament, then Unload filament. The selector also simulates heating, a failed load and an active print. Simulated readings reset when you change scenarios.

## Hot load

In Settings, turn **Hot load** off, save, then try Load filament in the demo. The feeder releases at the toolhead switch. Select Simulate heat and Finish load to complete the cycle. On a real printer, save while idle and restart Klipper manually before inserting filament. Verify the running mode on the panel. Heat using the printer dashboard.

- **ON** is the original default. RXFA holds the grip while waiting for extrusion permission, up to the configured timeout. When permitted it hands off and purges.
- **OFF** releases even when already hot. State 6 means staged, with no automatic heating, extrusion or purge. After heating, use Finish load with both sensors detecting filament. Abort clears the pending state without retracting. Complete loading before printing. Include _AUTOLOADER_CHECK_RESUME at the start of your RESUME macro. Staging state is lost on restart.
- Verify that the sensor trips before the filament hits the gears. Test at low feed speed first. Cold staging requires a working toolhead endstop.

## Controls

| Button | Existing macro | Conditions |
|---|---|---|
| Load | LONG_LOAD_FILAMENT | Idle, entry occupied, toolhead empty |
| Unload | RXFA_UNLOAD_FILAMENT (older RXFA configs use UNLOAD_FILAMENT) | Idle or failed, filament detected, extrusion permitted |
| Retry | A_RELOAD | Failed load, filament at entry |
| Finish load | FINISH_FILAMENT_LOAD | Waiting, hot, toolhead occupied |
| Abort cycle | AUTOLOADER_ABORT | Active or failed cycle |

An active print locks normal controls. Each live command asks for confirmation and checks fresh status. The UI reads every 1.2 seconds while visible, except during command submission. Controls lock during submission and on failed reads. Klipper may reject a command even if the HTTP request succeeds. Check the console and sensors. If a request times out, verify actual printer state before retrying. Disconnect only stops monitoring. Abort cannot interrupt a running move. Use your printer's emergency stop for immediate intervention.

If the page shows HTTP 401 or 403, check existing authentication. A 404 or HTML response usually means the API is not proxied at this address. If objects are unavailable, check Klipper readiness, macro names and both filament switches. The panel does not store API keys.

## Verification

The offline UI and mocked status and command paths were tested. Live printer testing is pending. Run the regression checks with Node 18+ from the package directory using `node test.cjs`. No dependency installation is needed.

[Pin setup and automatic RXFA installation](PINS.md) · Run node test-pins.cjs for simulated installation tests.
