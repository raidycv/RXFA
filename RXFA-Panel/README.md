# RXFA Control Panel · v0.5 beta

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.5.zip) · [Uninstall the panel](UNINSTALL.md) · [Download RXFA](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip) · [Download API 5 configuration](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

## Installation

### Automatic installation

SSH into your printer host and run these commands to add RXFA to Mainsail.

```bash
cd ~ &&
git clone --depth 1 https://github.com/raidycv/RXFA.git &&
cd RXFA/RXFA-Panel &&
python3 dashboard.py install "$HOME/mainsail"
```

Refresh Mainsail and select **RXFA** in the sidebar. This installs the panel only. Your Klipper configuration stays unchanged.

**[Uninstall RXFA Panel](UNINSTALL.md)**

For Fluidd or a custom web root, replace `"$HOME/mainsail"` with the full path to your dashboard folder.

## Getting started with 0.5

Open **web/index.html** to try Calibration, Maintenance and Diagnostics offline. The panel starts in demo mode. For the calibration demo, enter maintenance, toggle entry to Clear, toggle the toolhead twice, then follow the checks. A staged demo load needs Simulate heat and Finish load. Demo values and diagnostics stay separate from live data.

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

## Optional Mainsail or Fluidd launcher

Use this option instead of step 3 below for an RXFA sidebar entry near Calibrations or Console. Check steps 1 and 2 first. From the extracted package on the printer host, supply the actual frontend root, for example:

~~~sh
python3 dashboard.py install "$HOME/mainsail"
~~~

For Fluidd use its own web root instead. The installer backs up index.html, adds a script tag and copies rxfa.html and rxfa-launcher.js. It refuses to overwrite different copies. Back up and move older RXFA files first. Refresh the page and click RXFA in the left navigation. The launcher detects common drawer layouts and falls back to a floating button when none is recognized. This is a browser-side addition, so it will not appear in the dashboard’s native menu editor. RXFA opens as a full page in the same tab. Use browser Back to return to the dashboard. A frontend update may remove the launcher. Reinstall after checking the files.

This is a local dashboard customization. Use it only with a static, root-hosted frontend and same-origin Moonraker proxy for one printer. RXFA does not follow a dashboard printer selector. Verify the destination before connecting. If embedding is blocked, open /rxfa.html directly. Keep security settings intact. To remove the launcher run:

~~~sh
python3 dashboard.py remove "$HOME/mainsail"
~~~

This leaves the standalone rxfa.html in place. Remove that file separately if desired. Installation and removal were tested with a sample web root. Real frontend versions and hardware still need testing.

## Connect a printer

This is a standalone web companion for the [RXFA macros](https://github.com/raidycv/RXFA/tree/main/Klipper). It uses the Moonraker HTTP API including config file management when you save in live mode. It runs in the browser and requires no extra Klipper service.

1. Verify that RXFA.cfg works on your printer first. Use the published object names and calibrate the servo and filament path for your machine. The example demo distances do not configure the printer.
2. On the printer host, identify the actual web root containing your Mainsail or Fluidd index.html. Use a trusted, access-controlled printer network. The web address must already proxy /printer/ to the intended Moonraker instance. The panel cannot use credentials saved inside other frontends. It supports same-origin access including an existing authenticated reverse proxy session. Keep authentication in place.
3. Copy the extracted package to the host. From its directory run the following example, replacing the path with your verified web root.

~~~sh
sh install.sh /absolute/path/to/frontend
~~~

Alternatively, copy only web/index.html into the web root under the new name rxfa.html. Do not replace the main frontend index.html. The installer refuses to overwrite an existing file. A frontend update may remove this extra file. To uninstall, remove only the added rxfa.html.

4. Append /rxfa.html to the printer's base address, keeping the same port. Open it and select Connect printer. Verify the displayed address. Check both sensor readings and nozzle temperature against the regular dashboard before sending any commands. A missing optional feeder_grip_confirm input displays No switch. The diagram illustrates the path, not measured travel.
5. Test idle first with the mechanism clear and emergency stop accessible. Inserting filament may start the existing automatic cycle even with this page closed. The panel never commands heat or resumes a print. Heat in the regular dashboard if needed. Only use Finish load for a pending hot handoff.

## Controls

| Button | Existing macro | Conditions |
|---|---|---|
| Load | LONG_LOAD_FILAMENT | Idle, entry occupied, toolhead empty |
| Unload | UNLOAD_FILAMENT | Idle or failed, filament detected, extrusion permitted |
| Retry | A_RELOAD | Failed load, filament at entry |
| Finish load | FINISH_FILAMENT_LOAD | Waiting, hot, toolhead occupied |
| Abort cycle | AUTOLOADER_ABORT | Active or failed cycle |

An active print locks normal controls. Each live command asks for confirmation and checks fresh status. The UI reads every 1.2 seconds while visible, except during command submission. Controls lock during submission and on failed reads. Klipper may reject a command even if the HTTP request succeeds. Check the console and sensors. If a request times out, verify actual printer state before retrying. Disconnect only stops monitoring. Abort cannot interrupt a running move. Use your printer's emergency stop for immediate intervention.

If the page shows HTTP 401 or 403, check existing authentication. A 404 or HTML response usually means the API is not proxied at this address. If objects are unavailable, check Klipper readiness, macro names and both filament switches. The panel does not store API keys.

## Verification

The offline UI and mocked status and command paths were tested. Live printer testing is pending. Run the regression checks with Node 18+ from the package directory using `node test.cjs`. No dependency installation is needed.

[Pin setup and automatic RXFA installation](PINS.md) · Run node test-pins.cjs for simulated installation tests.
