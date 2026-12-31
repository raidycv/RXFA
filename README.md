# RXFA V3.5 · RX Filament Autoloader

**[▶ Original RXFA on YouTube](https://www.youtube.com/shorts/GogxG9mgiCw)** &nbsp; · &nbsp; [Previous MakerWorld print profile](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) &nbsp; · &nbsp; [Interactive BOM](https://raidycv.github.io/RXFA/) &nbsp; · &nbsp; [Klipper setup](Klipper/)

**[Lightweight RXFA installer · SSH](#installation)** · [Update RXFA](#update-rxfa) · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager)

**[▶ Try the interactive single-feeder demo](https://raidycv.github.io/RXFA/demo.html)** · No printer required. Try Load and Unload, change themes, or explore a simulated failed load.

[Web UI guide](#web-ui-guide) · [KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[![RXFA V3.5 left mount with blue housing, grip indicator and orange filament](Media/V3.5/RXFA-V3.5.jpg)](Media/V3.5/RXFA-V3.5.jpg)

| [▶ How it works · 3D cutaway](https://raidycv.github.io/RXFA/videos/#mechanism) | [▶ Web UI · Loading cycle](https://raidycv.github.io/RXFA/videos/#ui) |
| :---: | :---: |
| [![Servo closes the carriage, gears feed filament and the grip releases](Media/RXFA-V3-Feed-Cycle-Cutaway.gif)](https://raidycv.github.io/RXFA/videos/#mechanism) | [![Web panel tracking filament from entry to toolhead](Media/RXFA-UI/overview-demo.gif)](https://raidycv.github.io/RXFA/videos/#ui) |

**[▶ Watch the V3.3 assembly · 42 seconds with sound](https://raidycv.github.io/RXFA/videos/#assembly)** · [Download MP4](https://raidycv.github.io/RXFA/videos/RXFA-V3.3-Left-Silver.mp4)

[![Left-mount RXFA V3.3 assembly, magnet pair and BMG filament feed](docs/videos/assembly.jpg)](https://raidycv.github.io/RXFA/videos/#assembly)

I built RXFA because I got tired of pushing filament through two meters of PTFE tubing every time I changed a spool. 😂

Slide the filament into the inlet and the sensor triggers the servo. The carriage closes, the BMG gears feed the filament to the toolhead, and the carriage opens again. During printing, the toolhead extruder pulls the filament freely.

I use RXFA on three of my DIY printers. V3 replaces the original compression-spring linkage with the redesigned servo-driven mechanism. If you’ve built my [RX Toolhead](https://makerworld.com/en/models/2816460-rx-toolhead-v5-5-using-bambu-h2s-a1-gear-hotend#profileId-3135684), you’ll recognize the blue and black!

## Choose your sensors

**You can start with just the feeder sensor.** Add a toolhead switch for automatic arrival detection, or a third switch to check that filament has passed the extruder gears.

| Total | Sensor locations | What RXFA can confirm |
| --- | --- | --- |
| **1** | Feeder entry | Detects filament at the feeder. On request, RXFA stages it using measured PTFE travel. Arrival at the toolhead is unconfirmed. |
| **2** | Feeder + toolhead inlet | The inlet switch detects arrival. **Handoff** moves filament just past the extruder gears and stops. |
| **3** | Feeder + toolhead inlet + after the extruder gears | **Preheat to purge temperature.** Hot loading advances filament to the hotend. The third switch confirms passage beyond the gears before purge. |

<img src="Media/RXFA-V3.3-Sensor-Guide.png" width="620" alt="RXFA sensor positions and filament travel for staging, handoff and hot loading">

**Runout during printing** · Choose Klipper `PAUSE`, No action or a custom macro independently for each RXFA-managed switch (defaults: feeder and inlet pause, after the gears no action) in [Pin setup → Runout actions](RXFA-Panel/PINS.md#runout-actions). Use the current main branch for this feature. The original v1.0.0 ZIP predates it.

Open **Settings → Pin setup → Read printer**. Enter your sensor pin names or select existing Klipper switches. For a feeder-only build, enter the measured travel and export the staging configuration. [Follow the setup for your sensor count →](RXFA-Panel/PINS.md#choose-your-sensors)

## Downloads

**[Download RXFA · full project ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)** · [V3.3 hardware list and CSV](Hardware/README.md) · [RXFA.cfg · example Klipper setup](https://github.com/raidycv/RXFA/raw/refs/heads/main/Klipper/RXFA.cfg)

### RXFA Control Panel · v1.0.0 stable

**[Install stable v1.0.0 with SSH](#installation)** (recommended) · [Manual ZIP download](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · [Destination controls](RXFA-Panel/README.md#destination-controls)

See [sensor setup](RXFA-Panel/PINS.md#choose-your-sensors) before installing. The example RXFA.cfg uses two sensors.

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Complete uninstall](RXFA-Panel/UNINSTALL.md#complete-uninstall) · [Download panel-compatible RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[Board presets and pin references](RXFA-Panel/BOARDS.md) · [Pin setup](RXFA-Panel/PINS.md)

Open `web/index.html` from the extracted panel ZIP to try calibration and diagnostics in demo mode. Live maintenance and counters require the included API 5 configuration. Review your wiring and servo limits before installation. Use only one RXFA configuration. Hardware testing is pending.

## RXFA V3.5 · hardware

[CAD assembly](CAD/V3.5/) · [Download STEP ZIP](CAD/RXFA-V3.5-CAD.zip) · [All 20 STLs](STL/V3.5/RXFA-V3.5-STL.zip) · [Left mount](STL/V3.5/Left-Mount/) · [Right mount](STL/V3.5/Right-Mount/)

Choose one side and print P01–P08. Add P09 and P10 together for the optional lid. V3.5 revises mounting alignment and separates the left and right hardware in the STEP tree. Physical fit testing is pending.

## RXFA V3.4 · hardware update

V3.4 updates the enclosure (P01), optional top lid (P09) and grip indicator (P10) for both left and right mounts. P02–P08 and the hardware list are unchanged from V3.3.

**Choose one mount and print the complete V3.4 set.** Use P01–P08 for the mechanism and enclosure. Include P09 and P10 for the optional lid and grip indicator.

| V3.4 downloads | Contents |
|---|---|
| [Named STEP](CAD/V3.4/RXFA-V3.4-Named-Assembly.step) · [CAD ZIP](CAD/RXFA-V3.4-CAD.zip) | Left and right assemblies with printed parts, hardware groups and reference filament |
| [All STLs](STL/V3.4/RXFA-V3.4-STL.zip) · [Left mount](STL/V3.4/Left-Mount/) · [Right mount](STL/V3.4/Right-Mount/) | 10 separate STLs per side, exported from the V3.4 STEP |
| [Hardware list](Hardware/README.md) · [CSV](Hardware/RXFA-V3.3.csv) · [Interactive checklist](https://raidycv.github.io/RXFA/) | Two Ø6 × 3 mm magnets per unit |
| [Assembly reference](Assembly/V3.2/README.md) | The V3.2 illustrations show the earlier lid and omit P10. See the V3.3 cover above for the indicator. |

### Assembly notes

1. Choose the matching left or right set. Install the heat-set insert from inside the link and attach the link before fitting the idler axle.
2. Test both magnets for repulsion before seating them with like poles facing. Check free carriage movement.
3. Calibrate servo limits with the linkage disconnected. Route the cables through the side opening before seating the mechanism.
4. For the optional cover, check that the indicator moves freely in the lid slot and follows the grip throughout its travel. Verify clearance with power off before operating.

The cutaway video shows the earlier V3 mechanism. The [previous V3 files](STL/V3/) and [V3.2 snapshot](https://github.com/raidycv/RXFA/tree/1e05bda37406f12acb231caa1203af539b940606) remain available for older builds.

## RXFA Panel for Mainsail, Voyager UI and Fluidd

**🌐 Multilingual web panel** — Choose English, Português, Español or 简体中文 (Simplified Chinese) using the globe before **Pin setup** on the main page. Your browser remembers your choice. The main controls and settings are translated. Some help text and diagnostic messages remain in English.

<a id="web-interface-preview"></a>

### Web UI guide

**Overview** shows RXFA connected to Mainsail with a live nozzle camera. The five examples below it use the offline panel. Click any image to enlarge it.

[![Connected Mainsail dashboard with the Original drive, green filament and live nozzle camera](Media/RXFA-UI/overview-mainsail.webp)](Media/RXFA-UI/overview-mainsail.webp)

- **Filament path** starts in **Original** view. Choose **Twin Rail** from the dropdown to switch designs. Check the sensor readings below the animation to confirm filament position.
- **Controls** shows nozzle temperature and provides loading, unloading, cutting and homing shortcuts. Select **Already cut** to skip the cutter on the next unload.
- **Filament actions** lets you choose a material, set cooldown and select what happens before a print, after a print or on cancellation. Choose **Apply & restart** while idle and wait for Klipper to reconnect.

[Watch the 15-second loading and grip-release demo](https://raidycv.github.io/RXFA/videos/#ui) · Offline simulation with a sample camera image.

#### Pin setup

On a connected printer, select **Read printer**. Verify the board revision, MCU, motor socket and sensor pins against your wiring. The offline example shows the manual fields. **No toolhead sensor** is a separate staging-only setup.

[![Manual feeder, servo and filament sensor pins](Media/RXFA-UI/pin-setup.webp)](Media/RXFA-UI/pin-setup.webp)

#### Calibration and unload settings

| Calibration · Step 5 | Settings → Unload |
|---|---|
| [![Set search distance and measure feeder travel](Media/RXFA-UI/calibration.webp)](Media/RXFA-UI/calibration.webp) | [![Unload settings with shared retract, park distance and speed](Media/RXFA-UI/settings.webp)](Media/RXFA-UI/settings.webp) |
| Enter the **Tip past entry switch** and an independent **Search limit**. Select **Measure travel**. When Sensor 1 triggers, review the result and choose **Use in Feed settings**. RXFA adds the tip offset once. | **Park distance** sets how far to pull toward the feeder after Sensor 1 clears. Keep the tip inside the PTFE tube. You can set this without entering a staging-only PTFE distance. |

#### Material profiles and diagnostics

| My profiles | Diagnostics |
|---|---|
| [![Material profile editor with color, nozzle temperature, feed speed, grip and purge](Media/RXFA-UI/material-profiles.webp)](Media/RXFA-UI/material-profiles.webp) | [![Cycle statistics, recent issues and diagnostic report export](Media/RXFA-UI/diagnostics.webp)](Media/RXFA-UI/diagnostics.webp) |
| Save a material’s color, temperature, feed speed, grip and purge length. Use **Apply tuning** to apply its tuning values. | Review loads, unloads, retries and estimated travel. The demo shows browser totals. On a connected printer, check totals since Klipper started and lifetime totals when persistence is configured. Select **Export diagnostic report** for troubleshooting. |

[Panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Complete uninstall](RXFA-Panel/UNINSTALL.md#complete-uninstall) · [Panel RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg) · [Full RXFA ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

## Installation

**No full-project ZIP or CAD download is needed.** Install directly on your Klipper host using SSH. The installer uses a Git partial clone and sparse checkout, so it checks out only `RXFA-Panel/` and `Klipper/` (the web panel, setup tools, KlipperScreen integration and Klipper configuration). CAD, STL, assembly guides, videos, media and slicer assets are not downloaded. The same installer supports Mainsail, Voyager UI and Fluidd.

> [!IMPORTANT]
> Finish any print first. Verify your wiring, driver current, filament sensors and servo limits for your own printer. Do not copy another printer's pins or bypass Klipper's extrusion safety checks.

### Connect by SSH

Open a terminal (or an SSH client such as PuTTY) and connect using your printer's actual user name and IP address or hostname:

```bash
ssh YOUR_USER@YOUR_PRINTER_IP
```

The commands below are run **on the printer host**, not in the printer's G-code console.

### Fresh installation · lightweight

Copy and paste this entire block into your SSH terminal if you do not already have an RXFA checkout. `--filter=blob:none` avoids downloading file contents outside the selected folders, and sparse checkout keeps only the printer-side files in the working tree:

```bash
cd ~ &&
git clone --filter=blob:none --sparse https://github.com/raidycv/RXFA.git &&
cd RXFA &&
git sparse-checkout set RXFA-Panel Klipper &&
python3 RXFA-Panel/setup.py install
```

The installer detects supported dashboards in their default locations. If you only want one interface, see the [Voyager](RXFA-Panel/README.md#voyager-ui), [Mainsail](RXFA-Panel/README.md#mainsail) or [Fluidd setup](RXFA-Panel/README.md#installation).

### Configure RXFA in the web UI

1. Refresh your printer dashboard. Open **Filament Autoloader** (RX logo / Autoloader in Mainsail).
2. **Feeder sensor only?** Follow the [staging-only instructions](RXFA-Panel/PINS.md#choose-your-sensors) instead of the remaining standard setup steps. For two or three sensors, open **Set up Klipper** or **Pin setup**, then **Read printer**. Verify your board, MCU, driver socket, sensor pins and servo wiring against the [pin setup guide](RXFA-Panel/PINS.md).
3. Review the generated configuration. Confirm the wiring checkbox and choose **Save config & restart**. Existing matching configurations/includes are preserved. Review any offered migration. Back up and compare custom configurations before making changes.
4. Klipper restarts automatically when idle. RXFA waits for Klipper to report the newly saved configuration as active, then refreshes to the main panel. If a restart is deferred, do it after the print is completed. Check every installed sensor with and without filament before running the motor.
5. Open **Calibration**, check servo endpoints, direction and configured travel, then supervise the first load and unload cycles.

[View the Pin setup example](#pin-setup) · [Full wiring and sensor guide](RXFA-Panel/PINS.md)

The [feeder-only setup](RXFA-Panel/PINS.md#choose-your-sensors) uses a separate configuration with limited destination controls and no standard KlipperScreen menu.

### Update RXFA

Older full clones can free disk space by running the block below once while idle, even after a Moonraker update. The installer switches clean project folders to a [printer-only checkout](RXFA-Panel/UPDATES.md#storage-on-older-installs). Add `--keep-full-checkout` if you also use this clone for design work.

Already installed RXFA in `~/RXFA`? Copy this block instead of cloning again:

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

Refresh the dashboard, open Pin setup and review any configuration upgrade prompt. Keep your existing printer-specific wiring and tuning. Do not overwrite a customized configuration without comparing it first.

### KlipperScreen installation

[![RX Autoloader touchscreen with Load, Unload, Retry, Abort cycle, Cut and temperature controls](Media/RXFA-UI/klipperscreen-glass.png)](Media/RXFA-UI/klipperscreen-glass.png)

*Illustration of the current KlipperScreen layout. Available controls depend on printer state and configuration.*

Check the entry sensor, toolhead sensor and nozzle temperature at the top. **Cut** runs the cutter separately. **Feeder only · no heat** is for filament already free of the extruder gears. The combined **G28 XY** shortcut appears when configured.

Install the optional touchscreen panel after the web UI and compatible RXFA.cfg are configured, and while the printer is idle.

```bash
python3 ~/RXFA/RXFA-Panel/screen.py install
```

Restart KlipperScreen and open the RX Autoloader menu. [Touchscreen details](RXFA-Panel/README.md#optional-klipperscreen-menu).

### KlipperScreen uninstall

```bash
python3 ~/RXFA/RXFA-Panel/screen.py remove
```

Restart KlipperScreen to remove the menu. This keeps your RXFA printer configuration intact.

## Moonraker Update Manager

Register RXFA once for future updates through your printer dashboard. On the printer host, run:

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/moonraker.py
```

When idle, restart **Moonraker**. In Mainsail, refresh **Machine → Update Manager → RXFA**. [Setup and update details](RXFA-Panel/UPDATES.md)

[Uninstall RXFA](RXFA-Panel/UNINSTALL.md) · [Complete uninstall](RXFA-Panel/UNINSTALL.md#complete-uninstall) · [Full configuration documentation](RXFA-Panel/README.md)

## Share your build

Show me how you mounted yours! Post a make on [MakerWorld](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) or open an issue with your build version, photos and feedback.

**RAIDY · RX Projects** · [License](LICENSE) · [Changelog](CHANGELOG.md)

