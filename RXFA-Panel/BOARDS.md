# RXFA motor socket presets

**Feeder** · Open **Pin setup → Read printer** first. Select the board revision, MCU and socket that match the wiring. Select **Apply motor pins** to fill STEP, DIR, ENABLE and UART. This edits the form only. Enter the servo and feeder switch pins. For the toolhead, [reuse a configured switch](PINS.md#reuse-a-toolhead-switch) or enter a new pin.

**Toolhead** · In **Toolhead extruder motor pins**, load the file containing both `[extruder]` and `[tmc2209 extruder]`. Select the toolboard and its exact Klipper MCU name. For `[mcu EBB]`, enter `EBB`. Use `mcu` for the primary controller. Editing the extruder is optional and independent of the feeder.

**Verification** · Confirm the physical connector and installed driver. The panel cannot detect the wiring. New DIR fields start without inversion. Existing DIR inversion is retained. ENABLE defaults to active low. Verify both against the actual installation. Check motor current and jumpers before use. Live checks compare running Klipper pin fields and board aliases. Offline files, pending changes and hardware wiring require separate checks.

The catalog contains 228 dedicated UART mappings across 51 profiles. SPI and shared UART options show reference pins only. Their bus, address or CS settings require separate configuration. Hubs and probes have no motor preset. Use only the listed sockets and verify the exact board revision against the linked reference. No physical hardware tests were performed.

## Mainboard

| Board and source | Mode | Sockets | Notes |
|---|---|---|---|
| [BTT Kraken V1.0](https://github.com/bigtreetech/BIGTREETECH-Kraken/blob/master/Firmware/generic-bigtreetech-kraken.cfg) | SPI | S1, S2, S3, S4, S5, S6, S7, S8 | Onboard SPI drivers. |
| [BTT Manta E3EZ V1.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-manta-e3ez.cfg) | UART | M1, M2, M3, M4, M5 |  |
| [BTT Manta M4P](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-manta-m4p.cfg) | UART | M1, M2, M3, M4 |  |
| [BTT Manta M5P V1.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-manta-m5p.cfg) | UART | M1, M2, M3, M4, M5 |  |
| [BTT Manta M8P V1.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-manta-m8p-v1.0.cfg) | UART | MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7, MOTOR8 |  |
| [BTT Manta M8P V1.1](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-manta-m8p-v1.1.cfg) | UART | MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7, MOTOR8 |  |
| [BTT Manta M8P V2.0](https://github.com/bigtreetech/Manta-M8P/blob/fabdfb8bdc4ab15db95ca48db4549e36c2b73ee2/V2.0/Firmware/generic-bigtreetech-manta-m8p-V2_0.cfg) | UART | MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7, MOTOR8 |  |
| [BTT Octopus Max EZ](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-octopus-max-ez.cfg) | UART | M1, M2, M3, M4, M5, M6, M7, M8, M9, M10 | Check M4 enable polarity against your driver. |
| [BTT Octopus Pro V1.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-octopus-pro-v1.0.cfg) | UART | MOTOR0, MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7 |  |
| [BTT Octopus Pro V1.1](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-octopus-pro-v1.1.cfg) | UART | MOTOR0, MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7 |  |
| [BTT Octopus V1.1](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-octopus-v1.1.cfg) | UART | MOTOR0, MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6, MOTOR7 |  |
| [BTT Octopus X7 · Troodon 2](https://github.com/YGK3D/Troodon-2-Klipper/blob/6b1b97c99d78ffd1b95655f4f2e39cd33c85d86a/Troodon2-Klipper-YGK3D-v1_2-printer.cfg) | UART | MOTOR0, MOTOR1, MOTOR2, MOTOR3, MOTOR4, MOTOR5, MOTOR6 | Troodon 2 community map. Check the PCB revision. |
| [BTT SKR 2](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-skr-2.cfg) | UART | X, Y, Z, E0, E1 |  |
| [BTT SKR 3](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-skr-3.cfg) | UART | X, Y, Z, E0, E1 |  |
| [BTT SKR 3 EZ](https://github.com/bigtreetech/SKR-3/blob/b5d842e9960893c412d653e3ff2528b47bebf0c7/Firmware/Klipper/generic-bigtreetech-skr-3.cfg) | UART | X, Y, Z, E0, E1 |  |
| [BTT SKR Mini E3 V3.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-skr-mini-e3-v3.0.cfg) | Shared UART | X, Y, Z, E | Shared PC11, TX PC10. Addresses X 0, Y 2, Z 1, E 3. |
| [BTT SKR Pico V1.0](https://github.com/Klipper3d/klipper/blob/f80637c298f8cfe7bf4c3fe57b5dbf7d40266e19/config/generic-bigtreetech-skr-pico-v1.0.cfg) | Shared UART | X, Y, Z, E | Shared gpio9, TX gpio8. Addresses X 0, Y 2, Z 1, E 3. |
| [BTT SKRat V1.0](https://github.com/bigtreetech/SKRat/blob/8dea1705eff2477cef9a5f80189a42a9148ccdf9/Firmware/Klipper/generic-bigtreetech-skrat-v1.0.cfg) | UART | X, Y, Z, E0, E1 |  |
| [FYSETC Hexa Distro Fusion](https://github.com/FYSETC/Hexa_Distro_Fusion/blob/main/README.md) | Hub | — | Distribution hub. Select the board that drives the motor. |
| [FYSETC Spider King](https://github.com/FYSETC/FYSETC-SPIDER-KING/blob/8aca02fd60cd8b71005cbe57ed0b6d56344beaf1/firmware/Klipper/printer.cfg) | UART | MOT1, MOT2, MOT5, MOT6, MOT8, MOT9, MOT10 | Only sockets listed with UART in the manufacturer sample. |
| [FYSETC Spider Pro](https://github.com/FYSETC/Venture_XL/blob/7c0ad7e7580a292bf317c1e4b5a7370f9d7d98a7/Firmware/stepper_spp.cfg) | UART | M0, M1, M2, M3 | M0–M3 only, as wired for TMC2209 on Venture XL. Check the driver type. |
| [FYSETC Spider V1.0](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/main/Fysetc_Spider_v1.x.cfg) | UART | X, Y, Z, E0, E1, E2, E3, E4 |  |
| [FYSETC Spider V2.2](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/main/Fysetc_Spider_v2.x.cfg) | UART | X, Y, Z, E0, E1, E2, E3, E4 |  |
| [FYSETC Spider V2.3](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/main/Fysetc_Spider_v2.x.cfg) | UART | X, Y, Z, E0, E1, E2, E3, E4 |  |
| [FYSETC Spider V3.0](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/main/Fysetc_Spider_v3.x.cfg) | UART | X, Y, Z, E0, E1, E2, E3, E4 |  |
| [FYSETC Spider V3.0 H7](https://github.com/FYSETC/FYSETC-SPIDER-H7/blob/e85307348d063912d183349a6f6a491d3e661a6b/klipper_config/printer_H7.cfg) | UART | X, Y, Z, E0, E1, E2, E3 | Only sockets in the H7 reference configuration. |
| [LDO Leviathan V1.2](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/main/LDO_Leviathan_v1.2.cfg) | UART | STEPPER0, STEPPER1, STEPPER2, STEPPER3, STEPPER4 | Low-voltage UART channels only. HV channels use SPI. |
| [LDO Leviathan V1.3](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/user_templates/mcu_defaults/main/LDO_Leviathan_v1.3.cfg) | UART | STEPPER0, STEPPER1, STEPPER2, STEPPER3, STEPPER4 | Low-voltage UART channels only. HV channels use SPI. |
| [Mellow FLY-D5P / DP5](https://docs.3dmellow.com/docs/ProductDoc/MainBoard/fly-d/fly-dp5/pin/) | UART | DRIVER0, DRIVER1, DRIVER2, DRIVER3, DRIVER4 |  |
| [Mellow FLY-Micro4](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_micro/cfg.md) | Shared UART | DRIVER0, DRIVER1, DRIVER2, DRIVER3 | Shared gpio9. Addresses 0–3 follow driver number. |
| [Mellow FLY-Super8](https://docs.3dmellow.com/en/docs/ProductDoc/MainBoard/fly-super/fly-super8/pin/) | UART | DRIVER0, DRIVER1, DRIVER2, DRIVER3, DRIVER4, DRIVER5, DRIVER6, DRIVER7 |  |
| [Mellow FLY-Super8 Pro H723](https://docs.3dmellow.com/en/docs/ProductDoc/MainBoard/fly-super/fly-super8-pro/pin/) | UART | DRIVER0, DRIVER1, DRIVER2, DRIVER3, DRIVER4, DRIVER5, DRIVER6, DRIVER7 |  |
| [MKS Monster8 V2](https://github.com/makerbase-mks/MKS-Monster8/blob/0116434039f06b17c72ed5d1c43724a9d4a5d81b/klipper%20firmware/generic-mks-monster8.cfg) | UART | X, Y, Z, E0, E1, E2, E3, E4 | X and Y share an enable pin. Use a dedicated socket. |

## Toolboard

| Board and source | Mode | Sockets | Notes |
|---|---|---|---|
| [BTT EBB SB2209 CAN STM32](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB%20SB2240_2209%20CAN/sample-bigtreetech-ebb-sb-canbus-v1.0.cfg) | UART | E |  |
| [BTT EBB SB2209 RP2040](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB%20SB2209%20CAN%20(RP2040)/sample-bigtreetech-ebb-sb-rp2040-canbus-v1.0.cfg) | UART | E |  |
| [BTT EBB SB2240 CAN](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB%20SB2240_2209%20CAN/sample-bigtreetech-ebb-sb-canbus-v1.0.cfg) | SPI | E | SPI example. Check the actual driver configuration. |
| [BTT EBB36 Gen2 V1.0](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB_GEN2/EBB36_GEN2/sample-bigtreetech-ebb36-gen2-v1.0.cfg) | UART | E |  |
| [BTT EBB36 V1.2](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB%20CAN%20V1.1%20and%20V1.2%20(STM32G0B1)/sample-bigtreetech-ebb-canbus-v1.2.cfg) | UART | E |  |
| [BTT EBB42 Gen2 V1.0](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB_GEN2/EBB42_GEN2/sample-bigtreetech-ebb42-gen2-v1.0.cfg) | UART | E |  |
| [BTT EBB42 V1.2](https://github.com/bigtreetech/EBB/blob/2b839d629b174dc1da4f470cd703e5b5fcb43cbe/EBB%20CAN%20V1.1%20and%20V1.2%20(STM32G0B1)/sample-bigtreetech-ebb-canbus-v1.2.cfg) | UART | E |  |
| [FYSETC H36 Combo V1](https://github.com/FYSETC/H36_Combo/blob/02d45de847669560eeac9b83d0ee8fc5d6876733/H36_combo_template.cfg) | UART | E |  |
| [FYSETC H36 Combo V2.0](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/toolhead/Fysetc_H36_Combo_V2.cfg) | UART | E |  |
| [FYSETC SB Combo V2](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/toolhead/Fysetc_SB_Combo_V2.cfg) | UART | E |  |
| [FYSETC SB-CAN-TH](https://github.com/FYSETC/FYSETC_SB_CAN_TOOLHEAD/blob/ce6529052fbbf3f2f01026bc6dcd1714508ef446/sb_can_th.cfg) | UART | E |  |
| [Mellow FLY-SB2040 V1](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/toolhead/Mellow_SB2040_v1.cfg) | UART | E |  |
| [Mellow FLY-SB2040 V2](https://github.com/Frix-x/klippain/blob/c8b3197c6ea2f54bb20a9fff336d4d8fa21e6266/config/mcu_definitions/toolhead/Mellow_SB2040_v2.cfg) | UART | E |  |
| [Mellow FLY-SB2040 V3](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_sb2040_v3/cfg.md) | UART | E |  |
| [Mellow FLY-SHT36 V1](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_sht36_42/cfg.md) | UART | E |  |
| [Mellow FLY-SHT36 V2](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_sht_v2/cfg.md) | UART | E |  |
| [Mellow FLY-SHT36 V3](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_sht36_v3/cfg.md) | UART | E |  |
| [Mellow FLY-SHT42 V1](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_sht36_42/cfg.md) | UART | E |  |
| [MKS THR36 V1.0](https://github.com/makerbase-mks/MKS-THR36-THR42-UTC/blob/1de746c1f056791d990270688550f8fac6251927/MKS_THR.cfg) | UART | E |  |

## Expansion

| Board and source | Mode | Sockets | Notes |
|---|---|---|---|
| [AFC-Lite V1.0 · BoxTurtle](https://github.com/moggieuk/Happy-Hare/blob/b7c0a351c8dec7ff7f0c3a1dfb3b0ca94112703a/installer/boards/Kconfig.afc_lite_1) | UART | Gear0, Gear1, Gear2, Gear3 | Happy Hare gear numbering. Verify against the socket. |
| [AFC-Pro V1.0](https://github.com/moggieuk/Happy-Hare/blob/b7c0a351c8dec7ff7f0c3a1dfb3b0ca94112703a/installer/boards/Kconfig.afc_pro) | UART | Gear0, Gear1, Gear2, Gear3, Gear4, Gear5, Gear6, Gear7 | Happy Hare gear numbering. Verify against the socket. |
| [BTT Eddy Duo](https://github.com/Esoterical/voron_canbus/blob/2c0ce31344997e8e1c8e054b7e5051794112dd75/toolhead_flashing/common_hardware/BigTreeTech%20Eddy%20Duo/README.md) | Probe | — | Probe. Choose a motor controller. |
| [BTT MMB CAN V1.0](https://github.com/bigtreetech/MMB/blob/d144b3b71ebd9327a7953d1d32302c0eaed1398a/Firmware/sample-bigtreetech-mmb-canbus-v1.x.cfg) | UART | EZ1, EZ2, EZ3, EZ4 |  |
| [BTT MMB CAN V2.0](https://github.com/bigtreetech/MMB/blob/d144b3b71ebd9327a7953d1d32302c0eaed1398a/Firmware/sample-bigtreetech-mmb-canbus-v2.0.cfg) | UART | EZ1, EZ2, EZ3, EZ4 |  |
| [DragonDinghy](https://github.com/Drachenkaetzchen/DragonDinghy/blob/6d22bdb2b6fae76baa85c33ecd3ead745e54f1d0/docs/specifications.md) | Hub | — | Peripheral expansion. Choose a motor controller. |
| [FYSETC PITB V1.0](https://github.com/FYSETC/FYSETC-PITB/blob/ae2243a508d2317141d0708277df40acab2d82da/V1.0/pitb.cfg) | SPI | X, Y | SPI channels. |
| [FYSETC PITB V2.0](https://github.com/FYSETC/FYSETC-PITB/blob/ae2243a508d2317141d0708277df40acab2d82da/V2.0/Klipper_Config/pitbv2.cfg) | SPI | X, Y | SPI channels. |
| [Mellow FLY-ERCF](https://github.com/Mellow-3D/klipper-docs/blob/6a176153885b585a8f171a28d2cba0fa800bacdd/docs/board/fly_ercf/cfg.md) | UART | Gear, Selector |  |

