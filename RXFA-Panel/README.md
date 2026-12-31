# RXFA Control Panel · v1.0.0 stable

**[Choose your 1-, 2- or 3-sensor setup](PINS.md#choose-your-sensors)** — Stage by measured distance, hand off just past the gears, or load to a preheated hotend for purge. Set individual runout macros in **Pin setup → Runout actions**. The standard example uses two sensors.

**v1.0.0** enlarges the square nozzle camera preview to a maximum width of 420 px and keeps the full camera frame visible.

The panel persists all print integration preferences, preserves unsaved selections during live updates, allows Apply while safely staged, and places the complete filament timeline beside the optional camera preview.

**Installation** Do not install during a print. The installer now automatically registers the RXFA Git checkout in `moonraker.conf` as `[update_manager RXFA]` when it finds the file at `<printer config>/moonraker.conf`. It backs up the file and safely avoids duplicate entries. After installation, restart Moonraker while idle once, then refresh **Machine → Update Manager**. For a nonstandard path, pass `--moonraker-config /path/to/moonraker.conf`. The standard path requires an entry sensor and a toolhead filament switch. In Pin setup, read the printer and open **Load, unload & cooldown settings**. Check the generated configuration, save it and restart Klipper only while idle. Updating the panel alone does not register new firmware macros.

- Turn Hot load off to seat the filament at the extruder gears without purging, if Klipper permits extrusion. Use Prepare to stop at Sensor 1. Choose Preheat & finish load, verify the suggested material target and select automatic finish. RXFA waits up to five minutes for ±4 °C, at least 170 °C and Klipper permission. Your selected load macro replaces the final purge after handoff. Without one, RXFA uses the built-in purge.
- Choose only synchronous printer macros you have verified. Avoid recursive, delayed or interactive routines. Idle unload runs the optional cut, then your unload macro, then feeder retract once the toolhead switch clears. The custom macro owns its temperature checks and must fully release the gears. The built-in extruder sequence requires heat. Paused unload uses the heated built-in sequence without cutting.
- If you cut at print end, select **Already cut** before unloading. The cut leaves filament in the gears. Both drives reverse together for **Shared retract**. After the inlet clears, the feeder finishes the unload. The same sequence runs hot or cold when Klipper permits extruder motion. If Klipper blocks cold motion, press **Unload**, choose your material temperature and select **Set target & unload**. RXFA waits for extrusion permission and the selected temperature before moving. The Klipper setting is `[extruder] min_extrude_temp`. Leave cold extrusion protection enabled. `min_temp` is a separate heater safety limit.
- Cooldown defaults to 120 seconds after completed cycles. Disable it or change the delay from 10 to 3600 seconds. The timer checks idle status and heater target every second. Run `RXFA_KEEP_HOT` before external preheat commands, particularly when requesting the same target. This cancels any pending automatic finish too.
- Without a toolhead sensor, use **No toolhead sensor** in Pin setup for a new, separate measured configuration. Specify six feeder pins and conservative measured tip travel. Export and review RXFA.cfg, include it once and restart when idle. Verify a clear path every time. Stage with Load before using the optional heated print-start handoff. Do not install the standard screen menu with this variant.
- Re-run the Mainsail installer after updating to activate the sidebar script. KlipperScreen has a dedicated touch panel with green Load, orange Unload, red Abort, and a link to the built-in KlipperScreen Extrude panel. Controls check live printer state and installed macros.


[Download stable 1.0.0 ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · [Uninstall the panel](UNINSTALL.md) · [Download RXFA](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip) · [Download API 5 configuration](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[Board and socket presets](BOARDS.md) · [Pin setup](PINS.md) · [Reuse an existing filament switch](PINS.md#reuse-a-toolhead-switch)

## Installation

### Mainsail · Voyager UI · Fluidd

SSH into the printer host. For a new install, use a partial clone with sparse checkout. It downloads only `RXFA-Panel/` and `Klipper/`; CAD, STL, assembly guides, videos and other project media are excluded.

```bash
cd ~ &&
git clone --filter=blob:none --sparse https://github.com/raidycv/RXFA.git &&
cd RXFA &&
git sparse-checkout set RXFA-Panel Klipper &&
python3 RXFA-Panel/setup.py install
```

Already have `~/RXFA`? Upgrade instead.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

Refresh the dashboard and open **Filament Autoloader → Set up Klipper**. Verify the printer address and pins, check the wiring box, then select **Save config & restart**. Keep the mechanism clear. Verified saves restart Klipper when idle. RXFA automatically returns to the main panel after confirming the newly saved configuration is active. If activation fails, the setup stays open with the error. During an active or paused print, restart manually after the job. The installed panel reads Moonraker automatically. Check the hostname and sensor readings before moving filament.

[Voyager UI](README.md#voyager-ui) · [Klipper setup](PINS.md) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](UNINSTALL.md)

#### Optional KlipperScreen menu

Run `python3 ~/RXFA/RXFA-Panel/screen.py install` and restart KlipperScreen. To remove the menu, replace `install` with `remove`. Install or upgrade the current RXFA.cfg first; see **Macros & pins** in web Settings. The panel names missing commands and supports the older API-5 LONG_LOAD_FILAMENT for loading when registered. Manual feed/retract has been removed from the RXFA overview and touchscreen. Use the normal KlipperScreen Extrude panel; calibration retains its guarded feeder tests. The old configuration is never silently overwritten.

The installer links the RX logo into installed themes, links the custom panel as `panels/rxfa.py`, and includes the menu in `~/printer_data/config/KlipperScreen.conf`. Use `--root` and `--config` for custom KlipperScreen paths. Existing installations must rerun screen.py install once to add the new panel link. Remove this menu before deleting the checkout. The guarded entry points are RXFA_LOAD_FILAMENT, RXFA_UNLOAD_FILAMENT and AUTOLOADER_ABORT. Disabled controls remain visible at 35% opacity. The material selector includes PLA, PETG, ABS, ASA, PA, TPU, printer-saved custom profile temperatures, and Unload 150 °C last. Open the stable material selection page, tap a profile and then Preheat, or tap Cooldown. Retry is enabled only after a failed idle load, and runs the installed A_RELOAD macro using configured retry distances. Profile tuning is still applied separately in the web UI. Select existing load, unload, cut and park macros in web Settings → Macros & pins → Load, unload & cooldown settings; do not rename RXFA entry points.

### RXFA data folder

The active configuration remains at `~/printer_data/config/RXFA.cfg`. Keep your existing `[include RXFA.cfg]`. New full-file backups from Settings, Pin setup, motor setup, the panel installer and Moonraker registration are saved in `config/RXFA/backups/`. KlipperScreen uses `config/RXFA/rxfa-screen.conf` after rerunning its installer. Do not include the backup directory in Klipper wildcard includes.

To organize old timestamped RXFA backups, check that no Klipper include references them, then run these commands **while the printer is idle**:

```bash
python3 ~/RXFA/RXFA-Panel/storage.py
# If KlipperScreen is installed:
python3 ~/RXFA/RXFA-Panel/screen.py install
```

Restart only KlipperScreen if its menu was migrated. The organizer moves only RXFA-prefixed timestamped backups, preserves collisions and leaves generic printer/extruder backups for manual review. No active firmware configuration is moved. Existing Moonraker profile data and shared Klipper saved variables stay in their original storage.

### Upgrading the macros

Updating the panel alone leaves printer files untouched. In **Pin setup → Read printer**, review the upgrade for a matching stock 0.6.7, 0.7.0 or 0.7.1 configuration. Verify wiring before installing. Custom configurations require a manual comparison with [the template](examples/RXFA.cfg). Update calls to `Long_LOAD_FILAMENT` in your own macros to `RXFA_LOAD_FILAMENT`. Existing `LOAD_FILAMENT` and `UNLOAD_FILAMENT` buttons are independent.

- Click nozzle temperature for material presets (PLA first, 150 °C unload preheat last), a custom target or Off. Cooldown on the main page switches off the nozzle only when safe. 150 °C is a preheat target; it does not bypass Klipper’s extrusion limit. The panel reads the configured extruder limit. Extruder moves require both Klipper permission and at least 170 °C. Cold staging and feeder-only retraction do not move the extruder. Set the correct temperature for your material. **Set target & unload** waits for the selected target ±4 °C and unload permission, then requests Unload once. Keep the page visible and connected. A changed target, filament state, print start, connection loss, cancellation or 10-minute timeout cancels the pending action without changing the heater target. 150 °C automatic unload requires a configured cold/cutter or feeder-only unload path.
- Manual Feed and Retract require an idle printer, extrusion temperature, entry occupied and a clear toolhead. Web distances are 10, 20, 50 and 100 mm. KlipperScreen adds 5 mm. The feeder checks the switches between 1 mm moves and uses the toolhead endstop on forward travel. Sensor latency can allow some extra travel.
- In Pin setup, select a separate configured filament switch or a macro exposing `variable_confirmed`. After handoff RXFA checks for filament or a numeric `confirmed` value of 1 before purge. Your macro must maintain and reset that value. RXFA reads it without executing the macro. Off uses only the primary switch.
- The animation illustrates motion using cycle state, grip commands or switch feedback, and print status. It does not measure rotation.

## Moonraker Update Manager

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

Open **Filament Autoloader** beside the RX logo in Voyager. When the dashboard imports **Autoloader** from Mainsail’s theme and RXFA verifies the link and displays the RX logo, the extra shortcut disappears. Otherwise use the original shortcut. The floating button works on smaller screens. For standalone access, visit `http://<printer-ip>:1977/rxfa.html` using your Voyager port. For a different instance add `--root "$HOME/voyager-ui-printer_2_data"` with the actual dashboard folder. Always verify the Moonraker address. RXFA uses the host and port serving the page, even when a different printer is selected inside a dashboard.

### Mainsail

Select the RX logo and **Autoloader** in the Mainsail sidebar. The installer uses the built-in embed route when it detects support in Mainsail’s assets. Older builds use a sidebar script. The installer updates only the RXFA entry in `~/printer_data/config/.theme/navi.json`. Keep the checkout in place.

**Updating the RX sidebar label?** After updating in Moonraker, run the following once to migrate the sidebar.

```bash
python3 ~/RXFA/RXFA-Panel/setup.py install --ui mainsail
```

Hard-refresh the original Mainsail dashboard. If the panel opens on its own, select **← Back** beside the RX logo to return to the dashboard. If a Mainsail update replaces its index, rerun the command above.

Specify `--ui mainsail --root "$HOME/mainsail" --config "$HOME/printer_data/config"` to override the paths. For Fluidd use `--ui fluidd`.

Run as the dashboard owner. Keep the checkout in place. The dashboard web server needs read access to the linked files and same-origin Moonraker routes for /printer/ and /server/. Do not weaken access controls. If you use the ZIP, run `python3 setup.py install` from the extracted folder and keep that folder.

### If controls are locked

**Set up Klipper** works before the RXFA macros are loaded. It reads the files for review, backs up existing files on approval, writes RXFA.cfg and adds `[include RXFA.cfg]` to printer.cfg when needed. Existing matching includes are preserved. No firmware changes happen until you confirm the wiring. If Klipper is already in error, resolve the console error first. Verify the firmware prerequisites, driver current, servo limits and RESUME integration in [Pin setup](PINS.md). A restart can move the servo.

## Getting started with 0.7

Open **web/index.html** to try Calibration and Diagnostics offline. Only an offline file opens in demo mode. A printer-hosted panel stays locked if live status is unavailable. For the calibration demo, enter maintenance, toggle entry to Clear, toggle the toolhead twice, then follow the checks. A staged demo load needs Simulate heat and Finish load. Demo values and diagnostics stay separate from live data.

**Hardware testing is pending.** The web interface alone cannot add firmware controls. Review the included **examples/RXFA.cfg** against your actual wiring, driver settings, endstop polarity and servo limits. The panel checks for API 5. Older configurations can use the original controls but cannot use manual service or firmware counters. Pin setup preserves existing macros when editing a previously installed configuration.

For a stock v0.4 configuration, run the following from the package folder on a local copy. The converter preserves the hardware section and tuning. It refuses customized operating macros and existing output files.

~~~sh
python3 upgrade.py /path/to/your/RXFA.cfg RXFA-review.cfg
~~~

Compare the result with your original before installing. Keep a backup outside Klipper include directories. Install only one RXFA configuration. Restart Klipper manually with the printer idle and verify the switches. For a custom macro set, manually compare **v04.cfg** and **examples/RXFA.cfg**. Neither file contains your personal wiring.

### Calibration and service controls

Do not start a print from another interface while servicing. The firmware suspends automatic insertion during maintenance and exits after 90 seconds without a service command. Exit explicitly before loading or printing. Insertion can trigger loading again after timeout. A direction test with both switches clear is for an empty path only. With the inlet occupied, the nozzle must permit extrusion. Jogging is blocked when the toolhead switch is occupied. Use the normal unload procedure then.

Stop jog prevents subsequent commands. Each command is at most 5 mm. For immediate shutdown use your printer emergency stop. Verify servo movement visually if there is no grip switch. In Step 5, leave the Sensor 2 limit at zero to measure to Sensor 1 with a cold nozzle. Check the inlet switch first. The feeder stops at the inlet or the search limit. Sensor 2 measurement also turns the extruder and requires preheating. Only a successful search fills the measured travel field. Use in Feed settings adds the tip offset once.

After updating the panel, use Pin setup → Read printer to upgrade older stock macros for cold measurement. Review the proposed changes before saving and restarting. Existing unload targets are preserved. New setups default to 150 °C and heated moves still require Klipper extrusion permission. Use cold feeder-only retraction only when the cut filament is free of the extruder gears. Park distance is independent of the staging-only PTFE export.

Live changes must be saved and Klipper restarted before the test cycle. The calibration test may purge hot filament.

### Overview: camera, filament color and quick actions

The nozzle temperature and cooldown controls are now in the main Controls card. Configure a compatible Moonraker webcam under Settings → Overview display. The optional square preview appears on the filament actions card; MJPEG streams are live and supported snapshots refresh periodically. During a job, the path uses G-code filament color/material where available, otherwise it retains the chosen profile. Edit the cutter macro from the cutter tile. Home XY and Home all require idle Klipper and the updated RXFA.cfg.

[15-second loading demo](../Media/RXFA-UI/overview-demo.mp4) (offline simulation).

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

The **Extruder → Handoff** action moves only the calibrated Shared advance and releases the feeder, seating the tip just beyond the gears. It works with a cold nozzle when Klipper permits extruder movement and never sets a heater target or purges. From the feeder it first stages at Sensor 1. If extrusion permission is unavailable, preheat before handoff. **Load hot** heats and finishes loading; Sensor 2 verification and purge are performed on the heated finish. Normal Load and automatic insertion also perform the shared handoff at Sensor 1 regardless of the Hot load switch whenever Klipper permits movement. Hot load controls the subsequent heated finish only. Prepare stops at Sensor 1. Calibrate the shared advance so the tip stops before the hotend.

In Settings, turn **Hot load** off, save, then try Load filament in the demo. On the printer, the feeder and extruder advance together by the calibrated shared advance, and then the feeder releases (if Klipper blocks movement, the filament remains staged at the sensor). Select Simulate heat and Finish load to complete the cycle. On a real printer, save while idle and wait for Klipper to restart before inserting filament. Verify the running mode on the panel. Click Nozzle temperature to set a target.

- **ON** is the original default. RXFA hands off when Klipper permits movement. It verifies Sensor 2 if configured and purges only when the nozzle is hot. Otherwise it stages at Sensor 1 or stops at the gears.
- **OFF** performs the shared advance (when Klipper permits extruder movement), releases the grip and stops without automatic heating or purge. State 6 may mean staged at Sensor 1 or seated at the gears; check the handoff status. After heating, use Finish load with both sensors detecting filament. If the tip has not entered the gears, select Unload while staged and idle to retract with the feeder alone, without heating. Seated filament requires the appropriate shared unload procedure. If the primary toolhead sensor is clear and entry occupied, idle unloading also uses the feeder alone. The feeder stops when the entry clears or the configured unload distance is reached. Fully loaded or uncertain filament still requires heat. Abort clears the pending state without retracting. Complete loading before printing. Include _AUTOLOADER_CHECK_RESUME at the start of your RESUME macro. Staging state is lost on restart.
- Verify that the sensor trips before the filament hits the gears. Test at low feed speed first. Cold staging requires a working toolhead endstop.

In your `PRINT_START` macro, place the following line **after the nozzle reaches printing temperature** (after your existing `M109` or `TEMPERATURE_WAIT`) and **before priming**.

```gcode
RXFA_PRINT_START AFTER_HEAT=1
```

RXFA starts handoff immediately. The printer macro is responsible for heating and waiting. Setting the target alone is insufficient. RXFA checks the minimum load temperature and Klipper extrusion permission. Temperature tolerance, stabilization and heat timeout apply to automatic heated finish outside print start.

## Controls

| Button | Existing macro | Conditions |
|---|---|---|
| Load | RXFA_LOAD_FILAMENT | Idle, entry occupied, toolhead empty |
| Unload | RXFA_UNLOAD_FILAMENT (older RXFA configs use UNLOAD_FILAMENT) | Idle feeder-only retract for staged/clear toolhead, otherwise idle or paused with extrusion permitted |
| Retry | A_RELOAD | Failed load, filament at entry |
| Finish load | FINISH_FILAMENT_LOAD | Waiting, hot, toolhead occupied |
| Abort cycle | AUTOLOADER_ABORT | Active or failed cycle |

An active print locks normal controls. Load and Unload send immediately after checking fresh status. Pausing permits unloading only. With a nonzero nozzle target, hot handoff and extruder unload accept ±4 °C while respecting Klipper permission and the 170 °C minimum. With Hot load OFF, use Nozzle temperature directly if heating is needed. Only Hot load ON with no target can prompt for heat on Unload. Controls lock during submission and on failed reads. Klipper may reject a command even if the HTTP request succeeds. Check the console and sensors. If a request times out, verify actual printer state before retrying. Disconnect only stops monitoring. Abort cannot interrupt a running move. Use your printer's emergency stop for immediate intervention.

If the page shows HTTP 401 or 403, check existing authentication. A 404 or HTML response usually means the API is not proxied at this address. If objects are unavailable, check Klipper readiness, macro names and both filament switches. The panel does not store API keys.

## Verification

The offline UI and mocked status and command paths were tested. Live printer testing is pending. Run the regression checks with Node 18+ from the package directory using `node test.cjs`. No dependency installation is needed.

[Pin setup and automatic RXFA installation](PINS.md) · Run node test-pins.cjs for simulated installation tests.

### Pre-cut filament

With Hot load off, Prepare stops at the toolhead sensor; ordinary Load attempts the shared handoff when extrusion is permitted. Only if the tip is already outside the gears and both sensors detect filament while idle, select **Tip already clear of gears** and press **Unload**. This runs the feeder alone once. RXFA cannot verify the cut. If the gears still hold the filament, release it first. Heat the nozzle for Finish load or normal extruder unloading.

### Destination controls

Prepare stops at the toolhead switch. Park withdraws the staged, ungripped tip until the switch clears. Load performs a single calibrated handoff only when Klipper permits extrusion. Check the handoff distance before using it. Load hot heats staged filament and purges after reaching the selected target within 4 °C. A custom load macro controls its own purge. The path animation estimates travel between actual sensor readings.

After-print actions default to Nothing. Choose **Park** or **Unload** and apply the setting. Add `RXFA_PRINT_END` once inside `PRINT_END` after the last print move, before `TURN_OFF_HEATERS`, `M104 S0` or `M84`. It starts reverse handoff directly while the job can still be marked printing. Never call it mid-print. The cutter is optional. Leave the cutter macro **Off** for a cutterless printer. With a cutter configured, RXFA runs it before reverse handoff. If your own print-end sequence handles cutting, use `RXFA_PRINT_END SKIP_CUT=1` instead. This skips only the RXFA cutter hook. Custom park and unload macros control their own internal actions. For built-in **After print → Park**, set **Settings → Unload → Park distance** above zero. A custom park macro overrides built-in after-print parking. A custom unload needs its own park macro. The built-in routine requires hot unload permission and both switches occupied. It performs the normal initial and shared retract, then requires Sensor 1 to be clear. If it is still occupied, the routine stops. Once clear, the feeder makes one continuous park move. The switches are checked before and after this move. Repeat print-end calls leave the tip parked. The configured distance is additional feeder travel toward the feeder from the first clear reading, not an absolute tip coordinate. Keep it within the actual free PTFE length. Zero preserves stop-at-clear for staged parking. The entry switch must stay occupied. Apply saves cooldown, after-print, before-print and cancellation preferences to the printer. Changes are retained across refreshes and Klipper restarts, using the existing save_variables store or verified RXFA.cfg updates with backups. Apply verifies the save and requests a Klipper restart when idle. It saves without restarting when staged or parked. Updating the firmware is required for staged Apply. Pin setup also stores automatic insertion preferences. Profile temperatures are adjustable starting points.

## Material profiles, print hooks and statistics (0.9 dev)

- Default profile colors: PLA green, PETG orange, ABS/ASA purple, PA/TPU yellow. Select a preset or save your own name, color, nozzle target, feeder speed, servo grip angle, purge and optional existing unload macro. Live saves use Moonraker's private RXFA database namespace; export/import JSON for backup. Selecting a profile changes the visual color and target fields only. Explicit **Apply tuning** changes verified runtime macro parameters while idle, until restart. It never heats or moves automatically. Verify the grip angle and your unload macro before applying.
- **Use spool color** reads the active Spoolman spool when configured in Moonraker.
- **Settings → Load** sets the heated load minimum (default 170 °C), heat timeout, purge distance and post-handoff purge speed (350 mm/min by default). Klipper must still permit extrusion.
- **Sensor 2 verification** uses the check selected in Pin setup. Off skips that check while retaining the configured sensor. With no second check, standard loading uses Sensor 1. Set extra search distance after shared advance (0–50 mm, shared with Pin setup) and approach speed (default 5 mm/s). Physical switches are checked between steps of at most 1 mm. A verification macro runs after the requested advance. Print-start verification requires a physical switch and respects the overall feed limit.
- Print start uses your printer’s own heating sequence. The Load tab keeps minimum temperature, Sensor 2 and purge settings.
- Add `RXFA_PRINT_START` to your print-start macro to check sensors and loader readiness. For automatic loading, run `RXFA_PRINT_START MODE=1` while idle **before submitting your print**, and wait for loading/finishing to complete. Do not call asynchronous loading during an active print. Add `RXFA_PRINT_END` after the final print move but before heater and motor shutdown and `RXFA_PRINT_CANCEL` after the job has been cancelled for optional release. User macros are not rewritten. For a cold-staged tip, select **Autoload + finishing** and place `RXFA_PRINT_START AFTER_HEAT=1` after your existing `M109` (or other blocking nozzle heat wait), before priming. With Sensor 2 installed, RXFA stops as soon as it detects filament after the gears. With only Sensor 1, RXFA finds the inlet if needed and runs the calibrated shared advance once. With only a feeder switch, use the measured configuration and stage manually first. Verify the tip before printing. Like Load, Autoload + finishing can reuse filament left at the entry after final retract (remove_tip=1) when idle with the toolhead switches clear. Search distance caps total commanded travel. A failed search stops without retries. Check the path and reload manually before continuing.
- **Diagnostics → Cycle statistics** shows **Since Klipper restart** and **Lifetime**. The session subtracts restored counters before calculating averages and percentages. The diagnostic JSON includes both ranges. On older firmware with saved totals, use **Macros & pins → Read printer** and review and save the updated stock configuration while idle to enable the session view. Without printer storage, Lifetime is a browser estimate. It detects counter decreases, can miss unobserved cycles or restarts, and resets when site data is cleared.
- For persistent firmware counters and the last 20 cycle summaries, use an existing Klipper `[save_variables]` configuration. If your printer does not have one, add **one** section yourself (example below, adjust the path for your installation). Never add a duplicate. Print preferences use this store if present; otherwise the panel saves the configuration with a verified backup. The firmware saves counters on terminal cycle events; sudden shutdown mid-cycle or calibration-only movements may not be persisted. Feeder distance is commanded travel; the animation and sensors do not measure actual filament movement.
  
  ```ini
  [save_variables]
  filename: ~/printer_data/config/saved_variables.cfg
  ```
- Upgrade from a matching 0.8.1 or older stock configuration through **Macros & pins → Read printer**. The updater preserves supported settings and linked sensors; custom macro edits are left unchanged for manual review. Restart only while idle. No changes to running printer files are made by updating the repository alone.

### Filament path controls

Unload and configured Load work with compatible older RXFA macro sets. Park and Prepare, and separate handoff without purge, require destination macros. Load hot prompts for a material temperature if the selected target is not ready; tap **Set target & load hot** to heat and begin automatically at ±4 °C with Klipper extrusion permission. Current destination macros use the configured feed and handoff distances and selected purge distance; older macros use their configured load and finish behavior. Keep the web page visible until the cycle has been handed off to Klipper. Cancellation stops pending automatic commands, not a move already executing; use Abort for an active cycle.

Voyager update removed the sidebar? See [Voyager sidebar recovery and optional automatic repair](UPDATES.md#voyager-sidebar-after-a-voyager-update).

### Optional downstream filament sensor

In Settings → Macros & pins, select **Second arrival check**. Off hides the
downstream stage. Choose a configured filament switch, enter the pin for a
new RXFA-managed `rxfa_nozzle` switch, or select a macro exposing
`variable_confirmed: 0`. The physical switch is located after the gears;
it confirms arrival near the hotend, not successful extrusion through the nozzle.
Configure a calibrated extra hot travel (0–50 mm, default 0) only if needed.
For a synchronous verification macro, select **Run selected macro** to reset
its confirmed variable before calling it. The macro must set confirmed to 1
only after real detection. Never use a macro that falsely reports filament.
The existing handoff checks and heater limits stay in effect; a failed arrival
check cancels purge. Existing configurations must be upgraded through Macros & pins.

### KlipperScreen feeder-only mode

**Feeder only · no heat** starts enabled. Load stages at the inlet sensor before the gears. Unload retracts staged filament until the feeder entry clears or the travel limit is reached. **Cut** separately runs the configured cutter macro, which may move the printer or heat the nozzle. No automatic cut is assumed. These controls require an idle printer. Turn off feeder-only mode for normal hot operation. Update RXFA.cfg and restart KlipperScreen after updating.

### Appearance

Choose Original, Rainbow, Gold or White in the header. Gold uses Space Grotesk, Inter and JetBrains Mono. The others use Sora, Outfit and Rajdhani. White follows the system light preference until you choose a theme. Previous Dark and Light choices map to Original and White. Preferences stay in this browser. Fonts are embedded for offline use.
