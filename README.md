# RXFA · RX Filament Autoloader

**[▶ Watch it work on YouTube](https://www.youtube.com/shorts/GogxG9mgiCw)** &nbsp; · &nbsp; [Print on MakerWorld](https://makerworld.com/en/models/3903753-rx-filament-autoloader#profileId-4530864) &nbsp; · &nbsp; [Interactive BOM](https://raidycv.github.io/RXFA/) &nbsp; · &nbsp; [Klipper setup](Klipper/)

**[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Download plugin ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.7.3.zip)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[<img src="Media/Feeder.png" alt="The blue RXFA mounted beside the printer, with the filament inlet on the left" width="310">](https://www.youtube.com/shorts/GogxG9mgiCw)

I built RXFA because I got tired of pushing filament through two meters of PTFE tubing every time I changed a spool. 😂

Slide the filament into the inlet and the sensor triggers the servo. The carriage closes, the BMG gears feed the filament to the toolhead, and the carriage opens again. During printing, the toolhead extruder pulls the filament freely.

I use RXFA on three of my DIY printers. If you’ve built my [RX Toolhead](https://makerworld.com/en/models/2816460-rx-toolhead-v5-5-using-bambu-h2s-a1-gear-hotend#profileId-3135684), you’ll recognize the blue and black!

## Downloads

**[Download RXFA · full project ZIP](https://github.com/raidycv/RXFA/archive/refs/heads/main.zip)** · [Hardware lists and CSV files](Hardware/README.md) · [RXFA.cfg · standard Klipper setup](https://github.com/raidycv/RXFA/raw/refs/heads/main/Klipper/RXFA.cfg)

### RXFA Control Panel · current development build

[Development ZIP](Downloads/RXFA-Panel-v0.8.1-dev.zip) · [Destination controls](RXFA-Panel/README.md#destination-controls)

Standard setup requires a toolhead filament sensor. Without one, export the [measured PTFE staging configuration](RXFA-Panel/README.md) from Pin setup. The ZIP links below are the stable 0.7.3 release.

[Download panel ZIP](https://github.com/raidycv/RXFA/raw/refs/heads/main/Downloads/RXFA-Panel-v0.7.3.zip) · **[Install RXFA](#installation)** · [Voyager UI](RXFA-Panel/README.md#voyager-ui) · [Moonraker Update Manager](#moonraker-update-manager) · [Uninstall](RXFA-Panel/UNINSTALL.md) · [Download panel-compatible RXFA.cfg](https://github.com/raidycv/RXFA/raw/refs/heads/main/RXFA-Panel/examples/RXFA.cfg)

[KlipperScreen install](#klipperscreen-installation) · [KlipperScreen uninstall](#klipperscreen-uninstall)

[Board presets and pin references](RXFA-Panel/BOARDS.md) · [Pin setup](RXFA-Panel/PINS.md)

Open `web/index.html` from the extracted panel ZIP to try calibration and diagnostics in demo mode. Live maintenance and counters require the included API 5 configuration. Review your wiring and servo limits before installation. Use only one RXFA configuration. Hardware testing is pending.

## Explore RXFA

[Feed cycle animation](Media/Feed-cycle.mp4) · [Interactive 3D model](Media/Interactive.html) · [Offline checklist](docs/index.html)  
Download the HTML files and open them in your browser.

## Choose your build

![Standard and Simplified assemblies](Media/Versions.png)

| | Standard | Simplified |
|---|---|---|
| Servo | 17 g digital | MG90S metal gear |
| Carriage | Two self-lubricating SF-1 bushings, 5 × 7 × 10 mm | Printed bores slide directly on the rods |
| Servo mounting | Two M3 × 10 mm countersunk screws | Two M2 screws sized to fit |
| Parts | [Standard BOM](https://raidycv.github.io/RXFA/#standard) | [Simplified BOM](https://raidycv.github.io/RXFA/#simplified) |
| Files | [STL](STL/Standard/) · [CAD](CAD/Standard/) | [STL](STL/Simplified/) · [CAD](CAD/Simplified/) |
| Assembly | [Standard guide](Assembly/Standard/) | [Simplified guide](Assembly/Simplified/) |

Both builds use two 5 × 45 mm smooth rods. Keep the frame, carriage, crank and link from the same version together.

## Before you start

1. Check the fit of the 6 mm crank bearing against the slotted link. Read the clearance notes in your guide before choosing between the regular link and the optional trial part.
2. **Twist the spring into the main frame before installing the carriage.** It should stay in place when you let go.
3. Check the full stroke by hand with power off. Set up the [Klipper configuration](Klipper/) for your pins, servo travel and tube length before loading filament.

## RXFA Panel for Mainsail, Voyager UI and Fluidd

### Web interface preview

Screenshots from the current development build in offline demo mode. Click any image to enlarge.

**Overview** — Live filament path, loading and unloading controls, material presets and print-cycle options.

[![RXFA overview](Media/RXFA-UI/overview.png)](Media/RXFA-UI/overview.png)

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
