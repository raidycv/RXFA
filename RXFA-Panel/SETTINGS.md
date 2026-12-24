# RXFA Panel 0.6 · Editable settings

Open Settings at the top of the panel. Each field has a unit and a short explanation. Edits stay in the dialog while switching tabs. Undo edits restores all five tabs. Closing without saving discards unsaved changes.

## Three ways to save

- **Demo** saves the mode and 21 values to this browser only. Speed, search limit and retry count update on the dashboard. Simulated animation timing stays fixed. Demo values never migrate to the printer.
- **Open .cfg** in demo mode reads your existing RXFA.cfg locally. Change a value and choose Download .cfg for a revised copy. Check your downloads for a renamed copy if you already have a file with that name. No network transfer is needed. The included example is for testing the editor only.
- **Connected printer** reads the existing RXFA.cfg directly from the top of Moonraker’s config folder. Save config shows the printer address and old and new values for confirmation. The file must be writable. A verified RXFA-<timestamp>.bak is created next to it before replacement. After successful verification, use your normal printer UI to restart Klipper when safe. Until then, the dashboard shows the running values. No automatic restart, heat or motion commands are issued by the settings editor.

## What to tune

| Tab | Settings |
|---|---|
| Feed | Total initial search distance, fast speed, length and speed of slow approach |
| Servo | Grip and release positions, signal reset and settling times |
| Retries | Attempt count, retract distance, forward distance, speed and sensor delay |
| Handoff | Heat timeout, joint feed distance and speed, purge distance |
| Unload | Initial extruder pull, shared pull, feeder-only distance and speed |

The slow section is part of the initial search distance. Retries can add extra travel. The servo release edit also updates initial_angle. Verify the real linkage limits and your extruder's max_extrude_only_distance. Input limits are editing guardrails and cannot guarantee mechanical fit.

## Requirements and recovery

The panel expects the published RXFA.cfg structure with literal numeric fields, including maximum_servo_angle and initial_angle. Switching OFF on a compatible legacy file upgrades the three load macros and inserts variable_hot_load. Check the backup and compare edits before restarting. Modified macro bodies may require manual merging. Existing pins and tuning are retained. Custom subdirectories and split includes require offline editing. On your frontend host, existing authenticated Moonraker routes must allow GET /server/files/config/... and multipart POST /server/files/upload as well as the existing printer routes. Do not disable access controls.

Start with an independent backup. Keep the printer idle, unpaused and supervised during saving. Do not insert filament, start a job or edit the file elsewhere. The editor checks idle status and compares the original before the backup and again before writing. These checks cannot lock out concurrent changes. Never include backup files in Klipper configuration wildcards.

If a save is interrupted or verification fails, inspect RXFA.cfg and the named backup in your printer's file manager before restarting. To restore, copy the verified original backup back to RXFA.cfg and check it before restarting. Keep a backup outside the printer host.

## Installation and upgrade

Follow README.md. The supplied installer refuses to overwrite files. For an upgrade, save your previous rxfa.html outside the web root and then install the new one. Reload the browser. No RXFA macro changes are required.

## Validation

Run node test-cold.cjs for the mode switch. From the extracted folder run node test.cjs and node test-settings.cjs examples/RXFA.cfg with Node 20 or newer. Tests simulate Moonraker and never contact your printer. Hardware and actual permissions remain untested.
