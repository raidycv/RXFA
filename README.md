# RXFA V3 · RX Filament Autoloader

**[▶ Original RXFA on YouTube](https://www.youtube.com/shorts/GogxG9mgiCw)** &nbsp; · &nbsp; [Previous MakerWorld print profile](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) &nbsp; · &nbsp; [Interactive BOM](https://raidycv.github.io/RXFA/) &nbsp; · &nbsp; [Klipper setup](Klipper/)

**[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Download plugin ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.7.3.zip)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[![RXFA V3: spring-free filament autoloader](Media/RXFA-V3-Hero.jpg)](Media/RXFA-V3-Hero.jpg)

| [▶ How it works · 3D cutaway](https://raidycv.github.io/RXFA/videos/#mechanism) | [▶ Web UI · Loading cycle](https://raidycv.github.io/RXFA/videos/#ui) |
| :---: | :---: |
| [![Servo closes the carriage, gears feed filament and the grip releases](Media/RXFA-V3-Feed-Cycle-Cutaway.gif)](https://raidycv.github.io/RXFA/videos/#mechanism) | [![Web panel tracking filament from entry to toolhead](Media/RXFA-UI/overview-demo.gif)](https://raidycv.github.io/RXFA/videos/#ui) |

Select either animation to play, pause or download the full 15-second video.

I built RXFA because I got tired of pushing filament through two meters of PTFE tubing every time I changed a spool. 😂

Slide the filament into the inlet and the sensor triggers the servo. The carriage closes, the BMG gears feed the filament to the toolhead, and the carriage opens again. During printing, the toolhead extruder pulls the filament freely.

I use RXFA on three of my DIY printers. V3 replaces the original compression-spring linkage with the redesigned servo-driven mechanism. If you’ve built my [RX Toolhead](https://makerworld.com/en/models/2816460-rx-toolhead-v5-5-using-bambu-h2s-a1-gear-hotend#profileId-3135684), you’ll recognize the blue and black!

## Downloads

**[Download RXFA · full project ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)** · [V3 hardware list and CSV](Hardware/README.md) · [RXFA.cfg · example Klipper setup](https://github.com/raidycv/RXFA/raw/refs/heads/main/Klipper/RXFA.cfg)

### RXFA Control Panel · v0.9.3-dev

[Development ZIP · v0.9.3-dev](Downloads/RXFA-Panel-v0.9.3-dev.zip) · [Destination controls](RXFA-Panel/README.md#destination-controls)

The example setup requires a toolhead filament sensor. Without one, export the [measured PTFE staging configuration](RXFA-Panel/README.md) from Pin setup. The ZIP links below are the stable 0.7.3 release.

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.7.3.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Download panel-compatible RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[Board presets and pin references](RXFA-Panel/BOARDS.md) · [Pin setup](RXFA-Panel/PINS.md)

Open `web/index.html` from the extracted panel ZIP to try calibration and diagnostics in demo mode. Live maintenance and counters require the included API 5 configuration. Review your wiring and servo limits before installation. Use only one RXFA configuration. Hardware testing is pending.

## V3 · one design

V3 is the current hardware design. The older Standard and Simplified printed sets are no longer distributed in the main branch; they remain available in repository history. The redesigned linkage eliminates the compression spring, adds one M3 heat-set insert and uses a serviceable **Ø3 × 30 mm dowel** at the BMG idler.

| V3 downloads | Details |
|---|---|
| [Complete CAD ZIP](CAD/RXFA-V3-CAD.zip) | Organized STEP assembly and eight individual editable STEP bodies |
| [Printable STL ZIP](STL/RXFA-V3-STL.zip) · [Individual STLs](STL/) | One file per printed part |
| [Hardware checklist](Hardware/README.md) · [Interactive BOM](https://raidycv.github.io/RXFA/) | Single V3 hardware inventory |
| [Illustrated assembly guide](Assembly/README.md) | Six steps and printable parts overview |
| [▶ How RXFA V3 works](https://raidycv.github.io/RXFA/videos/#mechanism) | 15-second 3D cutaway showing how the gears grip, feed and release the filament |
| [▶ RXFA web UI](https://raidycv.github.io/RXFA/videos/#ui) | 15-second loading demo from filament insertion to grip release |

### V3 exploded view

[![RXFA V3 exploded view with 17 numbered part labels](Media/RXFA-V3-Parts-Key.png)](Media/RXFA-V3-Parts-Key.png)

[Full-size labeled view](Media/RXFA-V3-Parts-Key.png) · [View without labels](Media/RXFA-V3-Exploded-Light-Blue.png) · [Assembly guide](Assembly/README.md) · [Hardware list](Hardware/README.md)

<details>
<summary>Parts key and mounting hardware</summary>

P codes identify printed parts. H codes identify hardware in the CAD assembly. Small components are shown with their assemblies.

| No. | Part | CAD reference and hardware |
|---|---|---|
| 01 | Idler dowel pin | H05 · Ø3 × 30 mm |
| 02 | BMG idler gear | H04 · H06 needle bearings |
| 03 | Outlet fitting | H08 · ECAS04 connector, collet and insert |
| 04 | Outlet guide | P05 · H13 mounting screws |
| 05 | BMG drive gear | H04 · motor side |
| 06 | Guide rods | H07 · two Ø5 × 45 mm rods |
| 07 | Main frame | P02 · H11 motor screws |
| 08 | Stepper motor | H03 · NEMA 17 and shaft |
| 09 | Enclosure | P01 · outer housing |
| 10 | Slotted link | P08 · H01 M3 heat-set insert and H18 link screw |
| 11 | Servo crank | P07 · H16 follower bearing, H17 follower screw, H19 servo screw and H20 washer |
| 12 | Idler carriage | P06 · two H15 SF-1 bushings |
| 13 | Rail support | P03 · H11 support screws |
| 14 | Servo | H02 · 17 g servo, mounts and output with H11 screws |
| 15 | Inlet guide | P04 · H12 mounting screws |
| 16 | Inlet fitting | H08 · ECAS04 connector, collet and insert |
| 17 | Filament switch | H09 · microswitch, H10 Ø3.5 mm ball and H14 screws |

</details>

[![RXFA V3 mechanism](Media/RXFA-V3-Mechanism.jpg)](Media/RXFA-V3-Mechanism.jpg)

[![RXFA V3 product detail](Media/RXFA-V3-Detail.jpg)](Media/RXFA-V3-Detail.jpg)

[![V3 printable parts](Assembly/Parts.jpg)](Assembly/README.md)

## Before you start

1. Use the V3 printable files together. Fit the two SF-1 bushings and the single M3 heat-set insert in the new slotted link. No compression spring is required.
2. Install the 30 mm dowel so the chamfered end remains accessible above the idler carriage. Fit the sensor and verify the filament path.
3. Check the complete servo stroke by hand with power off; set safe limits in [Klipper](Klipper/) for the V3 linkage before running a load cycle. Do not reuse old servo angles without calibration.

The original YouTube and MakerWorld links are retained for reference; the V3 files on this repository are the current hardware. The 3D clip illustrates movement rather than calibrated servo kinematics.

## RXFA Panel for Mainsail, Voyager UI and Fluidd

**🌐 Multilingual web panel** — Choose English, Português, Español or 简体中文 (Simplified Chinese) using the globe before **Pin setup** on the main page. Your browser remembers your choice. The main controls and settings are translated. Some help text and diagnostic messages remain in English.

### Web interface preview

Screenshots from the current development build in offline demo mode. Click any image to enlarge.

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

[Panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.7.3.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Panel RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg) · [Full RXFA ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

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

Refresh the dashboard and open **Filament Autoloader → Set up Klipper**. Verify the printer address and pins, check the wiring box, then select **Install RXFA.cfg + include**. Keep the mechanism clear. Verified saves restart Klipper when idle. During an active or paused print, restart manually after the job. The installed panel reads Moonraker automatically. Check the hostname and sensor readings before moving filament.

[Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Klipper setup](RXFA-Panel/PINS.md) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

### KlipperScreen installation

Install the optional RX Autoloader menu on a printer with KlipperScreen and the RXFA 0.7 panel macros already configured.

```bash
python3 ~/RXFA/RXFA-Panel/screen.py install
```

Restart KlipperScreen to display the menu.

### KlipperScreen uninstall

```bash
python3 ~/RXFA/RXFA-Panel/screen.py remove
```

Restart KlipperScreen to remove the menu. This keeps your RXFA printer configuration intact.

After updating, rerun `python3 ~/RXFA/RXFA-Panel/setup.py install --ui mainsail` for the sidebar label. See [upgrading the macros](RXFA-Panel/README.md#upgrading-the-macros) for manual travel, cold staged unloading and second-sensor checks.

## Moonraker Update Manager

Register RXFA once on the printer host.

```bash
cd ~/RXFA &&
git pull --ff-only &&
python3 RXFA-Panel/moonraker.py
```

When idle, restart **Moonraker**. In Mainsail, refresh **Machine → Update Manager → RXFA**. [Setup details](RXFA-Panel/UPDATES.md)

## Share your build

Show me how you mounted yours! Post a make on [MakerWorld](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) or open an issue with your build version, photos and feedback.

**RAIDY · RX Projects** · [License](LICENSE) · [Changelog](CHANGELOG.md)

