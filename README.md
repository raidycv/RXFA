# RXFA V3.2 · RX Filament Autoloader

**[▶ Original RXFA on YouTube](https://www.youtube.com/shorts/GogxG9mgiCw)** &nbsp; · &nbsp; [Previous MakerWorld print profile](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) &nbsp; · &nbsp; [Interactive BOM](https://raidycv.github.io/RXFA/) &nbsp; · &nbsp; [Klipper setup](Klipper/)

**[Install RXFA with SSH](#installation)** · [Update RXFA](#update-rxfa) · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[![RXFA V3.2 with optional top lid](Media/V3.2/RXFA-V3.2-Top-Lid-Installed.webp)](Media/V3.2/RXFA-V3.2-Top-Lid-Installed.webp)

| [▶ How it works · 3D cutaway](https://raidycv.github.io/RXFA/videos/#mechanism) | [▶ Web UI · Loading cycle](https://raidycv.github.io/RXFA/videos/#ui) |
| :---: | :---: |
| [![Servo closes the carriage, gears feed filament and the grip releases](Media/RXFA-V3-Feed-Cycle-Cutaway.gif)](https://raidycv.github.io/RXFA/videos/#mechanism) | [![Web panel tracking filament from entry to toolhead](Media/RXFA-UI/overview-demo.gif)](https://raidycv.github.io/RXFA/videos/#ui) |

Select either animation to play, pause or download the full 15-second video.

I built RXFA because I got tired of pushing filament through two meters of PTFE tubing every time I changed a spool. 😂

Slide the filament into the inlet and the sensor triggers the servo. The carriage closes, the BMG gears feed the filament to the toolhead, and the carriage opens again. During printing, the toolhead extruder pulls the filament freely.

I use RXFA on three of my DIY printers. V3 replaces the original compression-spring linkage with the redesigned servo-driven mechanism. If you’ve built my [RX Toolhead](https://makerworld.com/en/models/2816460-rx-toolhead-v5-5-using-bambu-h2s-a1-gear-hotend#profileId-3135684), you’ll recognize the blue and black!

## Downloads

**[Download RXFA · full project ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)** · [V3.2 hardware list and CSV](Hardware/README.md) · [RXFA.cfg · example Klipper setup](https://github.com/raidycv/RXFA/raw/refs/heads/main/Klipper/RXFA.cfg)

### RXFA Control Panel · v1.0.0 stable

**[Install stable v1.0.0 with SSH](#installation)** (recommended) · [Manual ZIP download](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · [Destination controls](RXFA-Panel/README.md#destination-controls)

The example setup requires a toolhead filament sensor. Without one, export the [measured PTFE staging configuration](RXFA-Panel/README.md) from Pin setup.

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Download panel-compatible RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[Board presets and pin references](RXFA-Panel/BOARDS.md) · [Pin setup](RXFA-Panel/PINS.md)

Open `web/index.html` from the extracted panel ZIP to try calibration and diagnostics in demo mode. Live maintenance and counters require the included API 5 configuration. Review your wiring and servo limits before installation. Use only one RXFA configuration. Hardware testing is pending.

## RXFA V3.2 · hardware update

V3.2 keeps the spring-free servo-driven mechanism and adds **two Ø6 × 3 mm repelling magnets**, a mirrored **right-mount** version, and an **optional top lid**. Choose one mounting orientation. The software remains RXFA Panel v1.0.0 stable.

**Important for V3 owners:** every existing printed part has been slightly revised in V3.2. Print a complete matching V3.2 set; do not mix V3 and V3.2 parts.

| V3.2 downloads | Details |
|---|---|
| [Complete CAD ZIP](CAD/RXFA-V3.2-CAD.zip) · [STEP assembly](CAD/V3.2/RXFA-V3.2-Named-Assembly.step) | Original V3.2 geometry; cleaned names for left/right assemblies and lids |
| [STL ZIP — both mounting variants](STL/V3.2/RXFA-V3.2-STL.zip) · [Individual STL files](STL/V3.2/) | 9 printable parts per orientation, including optional lid |
| [Sliced 3MF profile](STL/V3.2/RXFA-V3.2-Sliced-Profile.3mf) | Original supplied project; verify printer, nozzle and material settings before printing |
| [Hardware BOM](Hardware/README.md) · [CSV](Hardware/RXFA-V3.2.csv) · [Interactive checklist](https://raidycv.github.io/RXFA/) | Includes two repelling magnets per unit |
| [17-step V3.2 assembly guide](Assembly/V3.2/README.md) | Magnet installation before the carriage and optional top lid last |
| [Previous V3 CAD and print files](CAD/README.md#previous-v3-hardware) | The previous eight-part STL set remains available [here](STL/V3/) |

### Left or right mounting

Both left-mount and mirrored right-mount assemblies are included in the V3.2 STEP file. Choose the orientation that fits your printer.

### Magnetic repulsion and serviceable mechanism

[![V3.2 revised carriage, rail support and magnet detail](Media/V3.2/RXFA-V3.2-Magnet-Carriage-Detail.webp)](Media/V3.2/RXFA-V3.2-Magnet-Carriage-Detail.webp)

[![V3.2 cutaway showing the bushings, magnets, BMG gears and filament path](Media/V3.2/RXFA-V3.2-Drive-and-Magnets-Cutaway.webp)](Media/V3.2/RXFA-V3.2-Drive-and-Magnets-Cutaway.webp)

[![V3.2 cutaway showing the inlet sensor, steel ball, filament and servo crank](Media/V3.2/RXFA-V3.2-Filament-Sensor-Cutaway.webp)](Media/V3.2/RXFA-V3.2-Filament-Sensor-Cutaway.webp)

### Optional top lid

| Lid removed | Lid installed |
|:---:|:---:|
| [![Optional lid separated from the V3.2 mechanism](Media/V3.2/RXFA-V3.2-Top-Lid-Exploded.webp)](Media/V3.2/RXFA-V3.2-Top-Lid-Exploded.webp) | [![Optional lid installed on V3.2](Media/V3.2/RXFA-V3.2-Top-Lid-Installed.webp)](Media/V3.2/RXFA-V3.2-Top-Lid-Installed.webp) |

## V3.2 assembly guide

[**Complete 17-step assembly guide**](Assembly/V3.2/README.md) · [Hardware checklist](Hardware/README.md)

Install magnets with **like poles facing (N–N or S–S)**. Check repulsion before seating them. Finish the enclosure and verify the full grip/release movement before installing the optional top lid.

[![RXFA V3.2 complete 17-step assembly overview](Assembly/V3.2/RXFA-V3.2-Assembly-Overview.webp)](Assembly/V3.2/RXFA-V3.2-Assembly-Overview.webp)

The previous V3 illustrations remain available for archival reference: [15-step V3 assembly guide](Assembly/README.md) · [V3 parts key](Media/RXFA-V3-Parts-Key.png) · [V3 assembly overview](Assembly/V3/RXFA-V3-Assembly-Overview.webp).

## Before you start

1. Use one V3.2 mounting variant and match its printed parts. Fit the SF-1 bushings and M3 heat-set insert; no compression spring is required.
2. Install the two repelling magnets, check the 30 mm idler dowel, and verify the filament path.
3. Calibrate safe servo limits with the linkage disconnected first. Check the mechanism by hand with power off and supervise the initial load.
4. Fit the optional lid last, ensuring clearance around the linkage and filament path.

The previous V3 cutaway video illustrates the shared movement, not the revised V3.2 magnet or lid geometry. The older MakerWorld print profile remains for reference.

## RXFA Panel for Mainsail, Voyager UI and Fluidd

**🌐 Multilingual web panel** — Choose English, Português, Español or 简体中文 (Simplified Chinese) using the globe before **Pin setup** on the main page. Your browser remembers your choice. The main controls and settings are translated. Some help text and diagnostic messages remain in English.

### Web interface preview

Screenshots from offline demo mode. Click any image to enlarge.

**Overview** — Animated filament path and servo grip, nozzle temperature and cooldown in Controls, cutter and homing shortcuts, material presets, print-cycle options and an optional square camera preview. The filament color can follow supported G-code metadata.

**[Watch the 15-second loading and grip-release demo](https://raidycv.github.io/RXFA/videos/#ui)** · Offline simulation; the camera preview uses a sample image.

[![RXFA overview](Media/RXFA-UI/overview-new.jpg)](Media/RXFA-UI/overview-new.jpg)

| Calibration | Diagnostics |
|---|---|
| [![Calibration wizard](Media/RXFA-UI/calibration.png)](Media/RXFA-UI/calibration.png) | [![Diagnostics](Media/RXFA-UI/diagnostics.png)](Media/RXFA-UI/diagnostics.png) |
| Guided setup, servo and sensor checks, motor direction and travel calibration. | Cycle statistics, retry counts, error history and diagnostic report export. |

| Material profiles | Settings |
|---|---|
| [![Material profile editor](Media/RXFA-UI/material-profiles.png)](Media/RXFA-UI/material-profiles.png) | [![Autoloader settings](Media/RXFA-UI/settings.png)](Media/RXFA-UI/settings.png) |
| Save custom materials, filament colors, temperatures, speeds and purge distances. | Tune the autoloader, search parameters, back up or restore configuration. |

**Pin setup** — Board and motor socket presets, MCU selection, sensors and macro configuration.

[![RXFA pin setup](Media/RXFA-UI/pin-setup.png)](Media/RXFA-UI/pin-setup.png)

[Panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v1.0.0.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Panel RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg) · [Full RXFA ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

## Installation

**No ZIP download or manual extraction needed.** Install directly on your Klipper host using SSH. The same installer supports Mainsail, Voyager UI and Fluidd.

> [!IMPORTANT]
> Finish any print first. Verify your wiring, driver current, filament sensors and servo limits for your own printer. Do not copy another printer's pins or bypass Klipper's extrusion safety checks.

### Connect by SSH

Open a terminal (or an SSH client such as PuTTY) and connect using your printer's actual user name and IP address or hostname:

```bash
ssh YOUR_USER@YOUR_PRINTER_IP
```

The commands below are run **on the printer host**, not in the printer's G-code console.

### Fresh installation

Copy and paste this entire block into your SSH terminal if you do not already have an RXFA checkout:

```bash
cd ~ &&
git clone https://github.com/raidycv/RXFA.git &&
python3 RXFA/RXFA-Panel/setup.py install
```

The installer detects supported dashboards in their default locations. If you only want one interface, see the [Voyager](RXFA-Panel/README.md#voyager-ui), [Mainsail](RXFA-Panel/README.md#mainsail) or [Fluidd setup](RXFA-Panel/README.md#installation).

### Configure RXFA in the web UI

1. Refresh your printer dashboard. Open **Filament Autoloader** (RX logo / Autoloader in Mainsail).
2. Open **Set up Klipper** or **Pin setup**, then **Read printer**. Verify your board, MCU, driver socket, sensor pins and servo wiring against the [pin setup guide](RXFA-Panel/PINS.md).
3. Review the generated configuration. Confirm the wiring checkbox and choose **Install RXFA.cfg + include**. Existing matching configurations/includes are preserved. Review any offered migration. Back up and compare custom configurations before making changes.
4. Let Klipper restart only when idle. If a restart is deferred, do it after the print is completed. Verify the entry and toolhead sensor readings before motion.
5. Open **Calibration**, check servo endpoints, direction and configured travel, then supervise the first load and unload cycles.

[![RXFA pin setup — offline example](Media/RXFA-UI/pin-setup.png)](RXFA-Panel/PINS.md)

The normal configuration uses a toolhead filament sensor. If you build without one, follow the [measured PTFE staging setup](RXFA-Panel/README.md#getting-started-with-07); the staging-only variant does not support the full destination controls or standard KlipperScreen menu.

### Update RXFA

Already installed RXFA in `~/RXFA`? Copy this block instead of cloning again:

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/setup.py install
```

Refresh the dashboard, open Pin setup and review any configuration upgrade prompt. Keep your existing printer-specific wiring and tuning. Do not overwrite a customized configuration without comparing it first.

### KlipperScreen installation

[![RXFA KlipperScreen touchscreen controls — illustrative v1.0.0 preview](Media/RXFA-V3-KlipperScreen-UI.png)](Media/RXFA-V3-KlipperScreen-UI.png)

*Illustrative preview of the stable touchscreen panel. Available controls depend on printer state and your RXFA configuration.*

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

[Uninstall RXFA](RXFA-Panel/UNINSTALL.md) · [Full configuration documentation](RXFA-Panel/README.md)

## Share your build

Show me how you mounted yours! Post a make on [MakerWorld](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) or open an issue with your build version, photos and feedback.

**RAIDY · RX Projects** · [License](LICENSE) · [Changelog](CHANGELOG.md)

