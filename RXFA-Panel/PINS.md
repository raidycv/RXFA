# RXFA pin setup

The preview contains the original RXFA.cfg template. Open Pin setup in the header or in Settings. Save or undo numeric changes before opening the pin editor.

## Choose your sensors

Open **Settings → Pin setup → Read printer** before entering pins. The feeder entry switch counts toward the total. The panel numbers only the toolhead switches, so **Sensor 1** is at the toolhead inlet and **Sensor 2** is after the gears.

### 1 sensor · Feeder only

For a new installation, open **No toolhead sensor · measured PTFE travel**. Enter the six feeder pins, including the entry switch. Measure from the starting filament tip to just before the extruder gears. Enter a conservative **PTFE travel (mm)** and select **Export measured RXFA.cfg**. Use this file in place of the standard example.

Request staging manually. To finish after heating, verify the staged tip and use RXFA_PRINT_START after M109. The measured distance plus shared advance must fit within max_travel. Re-export and review older measured configurations before enabling this option. RXFA cannot confirm toolhead arrival with this setup. Automatic insertion, purge and unload are unavailable.

### 2 sensors · Automatic toolhead arrival

Enter the feeder entry pin and enable **Sensor 1 · toolhead inlet**. Select the existing **Toolhead filament switch** or enter its pin name. Leave **Sensor 2** off. **Prepare** stops at the inlet switch. For **Handoff**, bring the hotend to a temperature that permits extrusion and calibrate the handoff distance so filament stops just past the extruder gears.

### 3 sensors · Verify the hotend handoff

Complete the two-sensor setup, then enable **Sensor 2 · after extruder gears**. Under **Verification source**, select the existing downstream switch or enter its **Downstream sensor pin** for a new switch. Leave **Advance after gears (mm)** at zero unless you have calibrated the additional travel.

**Preheat the hotend to the material’s purge temperature.** Use hot loading to advance filament to the hotend. The third switch confirms passage beyond the gears before purge. Check nozzle flow separately.

![Sensor positions and loading destinations](../Media/RXFA-V3.3-Sensor-Guide.png)

For two or three sensors, review the generated configuration and follow the installation checks below. Test every installed switch with the filament path empty and occupied before starting a load.

## Runout actions

Open **Settings → Pin setup → Read printer → Runout actions**. Choose an action independently for each RXFA-managed switch. **Klipper PAUSE** pauses the print, **No action** leaves printing uninterrupted by that switch, and **Custom macro** runs an existing Klipper macro instead of PAUSE. For a custom action, enter a single macro name such as `CHANGE_SPOOL`. Put arguments or multiple commands inside your own wrapper macro. Verify each name exists on your printer.

| Switch | When filament leaves during a print | Default action |
|---|---|---|
| F · Feeder | Detects runout while filament may still remain in the PTFE tube. | PAUSE (including new measured-staging exports) |
| 1 · Inlet | Detects the tail reaching the toolhead before the extruder gears. | PAUSE |
| 2 · After gears | Detects the tail passing the downstream switch near the hotend. | No action |

The selected actions run only while printing and unpaused. Selecting No action keeps filament detection available for loading and verification. Select Klipper PAUSE to restore the default pause for the feeder or inlet, or No action to restore the downstream default. If a macro leaves printing active, the next switch can trigger its own action. Reused external switches keep their existing Klipper handlers. Configure those in the original switch section.

Review the preview, save RXFA.cfg and restart Klipper while idle. For a new feeder-only setup, select the feeder action before exporting the staging file. Existing measured-staging configurations must be updated manually in their original feeder switch section. Test switch states before printing and supervise the first runout test.

## Reuse a toolhead switch

On a new install, **Pin setup → Read printer** lists active Klipper filament switches under **Toolhead filament switch**. If `material_0` already exists it is preselected. Verify it is the actual toolhead switch. The pin field is read-only when linked.

RXFA keeps the original section, including its runout and insertion commands. It uses the same pin and polarity for the feeder endstop and reads the selected switch in the macros and panel. Review existing actions before moving filament. The switch must be enabled. Motion sensors and the dedicated feeder entry switch are excluded.

If no switch exists, enter the new toolhead pin to create `material_0`. Existing RXFA files retain their sensor definitions. An existing independent `duplicate_pin_override` section still requires manual integration.

## First installation

1. Use the web installation instructions in README.md. The same printer address must proxy /printer/ and /server/ to the intended Moonraker. Keep access controls in place. The preview server and downloaded HTML have no printer attached.
2. Back up your full printer configuration independently. Klipper should already be ready with pause_resume, virtual_sdcard, print_stats and respond configured. Check the RXFA example for supported manual stepper features, motor current, gearing, servo endpoints and RESUME integration. The installer does not change RESUME, driver type or hardware calibration. Set up your machine-specific RXFA.cfg offline first if the TMC2209 defaults are unsuitable.
3. Select **Set up Klipper** or open **Pin setup → Read printer** **before** typing your pin names. Confirm the printer address. This can run before RXFA is loaded. It reads the config root printer.cfg and RXFA.cfg when present. New setups start with blank pin fields. Choose the exact [board revision and socket](BOARDS.md), confirm the MCU name, then select **Apply motor pins**. Enter the servo and entry switch pins. Choose an existing toolhead switch or enter a new pin.
4. Verify every field against your board. Use the exact MCU name, for example ^EBB36:PD0 only for a board named EBB36 with the sensor on PD0. The entry pin is also used by loader_print_insert. The toolhead filament sensor is also the feeder endstop. The two bare pin names are synchronized in duplicate_pin_override. An existing independently managed override section requires manual integration.
5. Keep the printer idle and unpaused. Review the preview and acknowledge the checks. Choose **Save config & restart** and confirm. The installer backs up printer.cfg and any existing RXFA.cfg in the config root with timestamped .bak names. It writes and verifies RXFA.cfg first, then updates printer.cfg if needed. Do not run another edit or start a job during this process.
6. Keep clear. After verification, Klipper restarts automatically if idle. RXFA waits for the new configuration revision to become active, then refreshes to the main panel. If Klipper reports a configuration error or does not reconnect, the page retains the message and does not send another restart. During a print or pause, restart manually once the job ends. Verify all installed switches, release and grip with the linkage disconnected, then check motion direction under supervision. Insertion can cause automatic movement. A restart can move the servo.

The active include block in the example becomes

~~~ini
[include Eddy_Tap_EBB_Gen2.cfg]
[include EBB36_GEN2.cfg]
[include macros.cfg]
[include RXFA.cfg]
~~~

Commented includes are ignored. When there is no include the line goes before SAVE_CONFIG or at the end. A direct existing include or a matching root wildcard is left in place. The editor checks common straightforward conflicts, not every board alias, nested include, shared bus or pending change. Resolve complex layouts manually. Keep backups out of wildcard matches.

## Toolhead motor

Choose **Toolhead extruder motor pins**. The board selector appears after you read the extruder file. Presets require the existing extruder and dedicated TMC2209 UART sections in the same file. Choose Browse printer files, select the actual file containing [extruder] and choose Read selected file. Only existing STEP, DIR and ENABLE fields and a same-file TMC UART pin are editable. This is a separate save with a verified extruder-<timestamp>.bak containing the entire selected file. Close and reopen Pin setup after saving. Heater and thermistor settings are never targeted. Resolve shared driver pins, split definitions or aliases manually.

## Offline mode and recovery

Open printer.cfg for the include preview and optionally open an existing RXFA.cfg before editing. Download both files separately. A sample preview alone cannot generate your real printer.cfg. For the extruder, open your local file and download the edited copy. Offline checks cannot verify board wiring or active Klipper settings.

Each upload is checked by reading the file back. Multiple uploads are not atomic. After an interruption, do not restart until you have checked the actual files. Restore original files from the verified .bak copies if needed. For a first installation, remove the new RXFA include and move the newly created RXFA.cfg outside the included directory if rolling back. If a wildcard includes RXFA automatically, restoring printer.cfg alone may leave RXFA active.

### Runout during Park and Unload

RXFA keeps switches enabled. During print-end retraction it suppresses RXFA-managed pause and custom runout actions. Protection returns one second after motion finishes in the background, or immediately on a successful `RXFA_PRINT_START`. If a hook errors before it schedules the reset, a 90-second fallback clears the flag. Resolve any interrupted unload before printing.

**Reused Klipper switches** keep their own handlers. After upgrading RXFA, adapt the existing sensor section in place. Keep the same pin and replace the example PAUSE below with your existing runout action if needed. Klipper's built-in automatic pause must be off so the condition runs first. Do not disable the switch or define it twice.

```ini
pause_on_runout: False
runout_gcode:
    {% set s = printer['gcode_macro _AUTOLOADER'] %}
    {% if not s.suppress_runout and s.active != 2 and printer.print_stats.state == 'printing' and not printer.pause_resume.is_paused %}
        PAUSE
    {% endif %}
```

For a separate cutter, use the Wiki PRINT_END example with RXFA_RUNOUT_OFF before the cut and RXFA_RUNOUT_ON after parking. Remove any duplicate definitions of these built-in macros before upgrading. The manual guard has a 90-second fallback. With an RXFA-managed cutter, RXFA_PRINT_END alone handles the guard.
