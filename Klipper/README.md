# Klipper setup

**[Choose your 1-, 2- or 3-sensor setup](../RXFA-Panel/PINS.md#choose-your-sensors)** — Stage by measured distance, hand off just past the gears, or load to a preheated hotend for purge. Set individual runout macros in **Pin setup → Runout actions**. The standard example uses two sensors.

Start with the comments at the top of [RXFA.cfg](RXFA.cfg). These values come from one printer. Back up your configuration and check for duplicate pins, sections and macro names.

1. Confirm the prerequisites in the file, including support for manual stepper GCODE_AXIS and STOP_ON_ENDSTOP=try_home. Reserve R for the feeder. Update the MCU names and pins for your boards.
2. Measure your path. The example uses a 620 mm initial search limit and a 540 mm unload distance. Adjust both independently. Review retry, handoff and purge distances.
3. Disconnect the servo linkage for calibration. Set grip and release angles within the available travel and match initial_angle to the release angle. The example endpoints are 0° and 180°.
4. Put RXFA.cfg beside printer.cfg and add `[include RXFA.cfg]` once. Put `_AUTOLOADER_CHECK_RESUME` first in your existing RESUME macro. Restart Klipper with the path empty.
5. Insertion at idle can start the motor. Keep the gears clear and test each switch without feeding filament. Run `QUERY_BUTTON BUTTON=loader_print_insert` and `QUERY_FILAMENT_SENSOR SENSOR=material_0`. Verify the readings change when each switch is pressed and released.
6. With power off, reconnect the calibrated linkage. Supervise the first load. Heat the nozzle manually for handoff. Use `FINISH_FILAMENT_LOAD` for a pending hot handoff. Check the filament path before resuming.

By default, feeder and inlet runout call PAUSE, while the optional downstream sensor takes no action. You can choose PAUSE, No action or a custom macro independently in Pin setup. Resume manually after a pause. AUTOLOADER_ABORT clears pending work but cannot interrupt motion already executing.
