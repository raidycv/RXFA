# RXFA Panel 0.6 · Editable settings

Open Settings at the top of the panel. Each field has a unit and a short explanation. Edits stay in the dialog while switching tabs. Undo edits restores all five tabs. Closing without saving discards unsaved changes.

## Three ways to save

- **Demo** saves the mode and 22 values to this browser only. Speed, search limit and retry count update on the dashboard. Simulated animation timing stays fixed. Demo values never migrate to the printer.
- **Open .cfg** in demo mode reads your existing RXFA.cfg locally. Change a value and choose Download .cfg for a revised copy. Check your downloads for a renamed copy if you already have a file with that name. No network transfer is needed. The included example is for testing the editor only.
- **Connected printer** reads the existing RXFA.cfg directly from the top of Moonraker’s config folder. Save config shows the printer address and old and new values for confirmation. The file must be writable. A verified RXFA-<timestamp>.bak is created next to it before replacement. Verified saves request a Klipper restart after a fresh idle check. An active or paused job defers the restart until you do it manually.

## What to tune

| Tab | Settings |
|---|---|
| Feed | Total initial search distance, fast speed, length and speed of slow approach |
| Servo | Grip and release positions, signal reset and settling times |
| Retries | Attempt count, retract distance, forward distance, speed and sensor delay |
| Handoff | Heat timeout, joint feed distance and speed, purge distance |
| Unload | Initial extruder pull, shared pull, feeder-only distance, speed and minimum target |

The slow section is part of the initial search distance. Retries can add extra travel. The servo release edit also updates initial_angle. Verify the real linkage limits and your extruder's max_extrude_only_distance. Input limits are editing guardrails and cannot guarantee mechanical fit.

## Requirements and recovery

The panel expects the published RXFA.cfg structure with literal numeric fields, including maximum_servo_angle and initial_angle. Switching OFF on a compatible legacy file upgrades the three load macros and inserts variable_hot_load. Check the backup and compare edits before restarting. Modified macro bodies may require manual merging. Existing pins and tuning are retained. Custom subdirectories and split includes require offline editing. On your frontend host, existing authenticated Moonraker routes must allow GET /server/files/config/... and multipart POST /server/files/upload as well as the existing printer routes. Do not disable access controls.

Start with an independent backup. Keep the printer idle, unpaused and supervised during saving. Do not insert filament, start a job or edit the file elsewhere. The editor checks idle status and compares the original before the backup and again before writing. These checks cannot lock out concurrent changes. Never include backup files in Klipper configuration wildcards.

If a save is interrupted or verification fails, inspect RXFA.cfg and the named backup under RXFA/backups/ in your printer's file manager before restarting. To restore, copy the verified original backup back to RXFA.cfg and check it before restarting. Keep a backup outside the printer host.

## Installation and upgrade

Follow README.md. The supplied installer refuses to overwrite files. For an upgrade, save your previous rxfa.html outside the web root and then install the new one. Reload the browser. No RXFA macro changes are required.

## Validation

Run node test-cold.cjs for the mode switch. From the extracted folder run node test.cjs and node test-settings.cjs examples/RXFA.cfg with Node 20 or newer. Tests simulate Moonraker and never contact your printer. Hardware and actual permissions remain untested.


## Overview display and commands

Open Settings → Camera feed & print color. Select an enabled Moonraker webcam, or Off, and save display settings. RXFA shows MJPEG streams live and uses periodically refreshed snapshots when the configured camera has a supported snapshot URL. The square camera viewport preserves the image aspect ratio. The selection and color preference are stored in the browser per printer address.

With G-code color enabled, RXFA reads the active print's Moonraker file metadata. If the slicer omitted its color, a supported single material uses its profile color as a labeled default. Ambiguous multi-material jobs retain the manually selected color. No heater or tuning changes are applied.

In Overview → Controls, Edit cutter macro selects an existing printer macro and safely backs up RXFA.cfg before saving. Cut filament, Home XY, and Home all (G28) require the printer to be idle. The homing buttons use RXFA_HOME; compatible configurations upgrade through the panel when idle. The nozzle temperature card is at the top of Controls. It retains the protected preheat dialog and Cooldown action.

### G28 XY ✂️⏬

Select a cutter in Controls → Edit macro. With the updated RXFA.cfg loaded, the nozzle dialog and KlipperScreen offer RXFA_HOME_CUT_UNLOAD. It homes X and Y, runs the configured cutter, waits for queued motion and retracts with the feeder only. RXFA requests no heat. Only select a synchronous cutter that works cold, frees the filament from the extruder gears and raises an error on failure. RXFA cannot detect a missed cut. A custom cutter or homing override can issue its own commands. Keep the motion path clear. Both filament switches must detect filament and the printer must be idle with no recorded extruder grip. For filament already cut and free, use the existing pre-cut option instead.
It homes XY, runs the cutter once, then reverses both drives together by the shared unload distance at handoff speed. After the toolhead switch clears, the feeder retracts by the configured final distance at unload speed. If the switch stays occupied, check the cut and shared distance. Use a synchronous cutter that raises errors on failure and does not perform an additional unload. Klipper must permit extrusion before homing and after cutting. Preheat if necessary. The shortcut never changes the heater target itself. Only use the separate cold pre-cut option for filament already free of the gears.

### Preload on insertion

With automatic insertion and hot load enabled, a ready nozzle at an active target within 4 °C allows the normal hot finish. Otherwise RXFA releases the grip after the configured handoff if Klipper permits E movement, or at Sensor 1 if it does not. Prepare-only stops at the sensor. Calibrate handoff from the inlet switch to just past the gears, short of the melt zone. Gear position is inferred.

Select **Before print → Finish handoff after heating** and apply while idle. Place a single `RXFA_PRINT_START` after M109 and before priming. Apply does not edit PRINT_START. A bare hook follows the dropdown. To force this behavior regardless of the dropdown, put `RXFA_PRINT_START AFTER_HEAT=1` once in PRINT_START after the nozzle temperature wait and before your prime line, in place of the earlier RXFA preflight. Your prime routine must cover the remaining gear-to-nozzle distance. With secondary verification configured use Finish load while hot and idle before starting a print. Staging state does not survive a restart.

## Step 5 · Search distance

Enter the tip offset from the entry switch and an estimated maximum feeder movement for this test. The search limit is independent of the saved Feed distance. Use a conservative estimate, verify the sensor and supervise the test. Stop prevents the next move. The current move can finish.

The measured travel field starts empty. Measure travel fills it with the commanded distance when Sensor 1 triggers. This is an estimate in steps of up to 5 mm. You can enter a measured value yourself. Exclude the tip offset and any Sensor 2 travel from this field.

For example, 742 mm of travel plus an 8 mm tip offset gives a suggested search distance of 750 mm. Release and exit maintenance, select **Use in Feed settings**, review the change and save. The panel checks the active configuration after an idle restart.

## Step 6 · Test a full cycle

**Done** advances each calibration prompt without certifying the checks or sending a printer command. Leave maintenance using **Release & exit** before testing. Filament insertion can start auto-loading if enabled.

With a compatible RXFA configuration, **Load to handoff** stages filament at Sensor 1 without starting the extruder. **Unload** lets you repeat the test. A staged feeder-only retract can run cold when supported. Filament already in the extruder may require heating.

For staged filament, choose **Finish load**, select the correct material temperature and confirm **Heat & finish**. Klipper waits for extrusion permission and a nozzle temperature within 4 °C of the target. Check the purge before moving on. **Done** does not cancel a pending heat or motion command. Use **Abort cycle** to cancel a pending handoff and check the heater target separately.
