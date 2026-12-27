# RXFA V3.2 — assembly guide

Choose **one** mount orientation (left or mirrored right); keep the matching printed parts together. V3.2 adds two repelling magnets and the optional top lid. The previous V3 images are retained for shared steps; their original printed step numbers are reference numbers, not V3.2 sequence numbers.

[Hardware BOM](../../Hardware/README.md) · [V3.2 CAD](../../CAD/V3.2/RXFA-V3.2-Named-Assembly.step)

The new CAD illustrations show the supplied printed geometry, without separately modeled hardware in the STL. The pole diagram is schematic.

## Assembly sequence

### 01. Heat-set the insert from inside

![Shared V3 assembly illustration — Heat-set the insert from inside](../V3/RXFA-V3-01-heat-set-the-insert-from-inside.png)

### 02. Press in the two bushings

![Shared V3 assembly illustration — Press in the two bushings](../V3/RXFA-V3-02-press-in-the-two-bushings.png)

### 03. Attach the link before the idler

![Shared V3 assembly illustration — Attach the link before the idler](../V3/RXFA-V3-03-attach-the-link-before-the-idler.png)

### 04. Install the BMG idler and axle

![Shared V3 assembly illustration — Install the BMG idler and axle](../V3/RXFA-V3-04-install-the-bmg-idler-and-axle.png)

### 05. Mount the stepper and drive gear

![Shared V3 assembly illustration — Mount the stepper and drive gear](../V3/RXFA-V3-05-mount-the-stepper-and-drive-gear.png)

### 06. Seat the 5 mm guide rails

![Shared V3 assembly illustration — Seat the 5 mm guide rails](../V3/RXFA-V3-06-seat-the-5-mm-guide-rails.png)

### 07. Install the two repelling magnets

**Parts:** 2 × Ø6 × 3 mm disc magnets; P06 idler carriage and the opposing fixed rail support.

1. Locate the corresponding circular pockets facing each other between the guide rods.
2. Before inserting either magnet, bring their intended facing surfaces close together. They must **repel**, not attract. Flip one magnet if necessary.
3. Seat one magnet in each pocket, keeping their tested orientation. Check they are secure and do not protrude into the carriage's travel.
4. Continue with the carriage and rail support assembly. With power off, move the carriage by hand and check that it moves freely and the magnets push apart.

**Polarity:** N facing N, or S facing S. Opposite poles must not face one another.

`[S | N]  ←   →  [N | S]`

![V3.2 CAD: opposing magnet pockets between the guide rods (printed components only)](CAD-Views/mechanism.png)

![Like poles repel; N faces N](CAD-Views/magnet-repulsion.png)

### 08. Slide the carriage onto the rails

![Shared V3 assembly illustration — Slide the carriage onto the rails](../V3/RXFA-V3-07-slide-the-carriage-onto-the-rails.png)

### 09. Secure the rail support

![Shared V3 assembly illustration — Secure the rail support](../V3/RXFA-V3-08-secure-the-rail-support.png)

### 10. Assemble the inlet sensor

![Shared V3 assembly illustration — Assemble the inlet sensor](../V3/RXFA-V3-09-assemble-the-inlet-sensor.png)

### 11. Mount the filament guides

![Shared V3 assembly illustration — Mount the filament guides](../V3/RXFA-V3-10-mount-the-filament-guides.png)

### 12. Fit the crank and follower bearing

![Shared V3 assembly illustration — Fit the crank and follower bearing](../V3/RXFA-V3-11-fit-the-crank-and-follower-bearing.png)

### 13. Test closed grip then mount the servo

![Shared V3 assembly illustration — Test closed grip then mount the servo](../V3/RXFA-V3-12-test-closed-grip-then-mount-the-servo.png)

### 14. Connect and route the cables

![Shared V3 assembly illustration — Connect and route the cables](../V3/RXFA-V3-13-connect-and-route-the-cables.png)

### 15. Pass all cables through the opening

![Shared V3 assembly illustration — Pass all cables through the opening](../V3/RXFA-V3-14-pass-all-cables-through-the-opening.png)

### 16. Install the lower enclosure

![Shared V3 assembly illustration — Install the lower enclosure](../V3/RXFA-V3-15-install-the-enclosure.png)

### 17. Fit the optional top lid

**Parts:** P09 optional top lid matching the chosen left- or right-mount enclosure.

1. Complete the mechanism, cable routing and lower enclosure first. With the lid off, check the filament path and grip/release movement.
2. Power off. Align the top lid with the enclosure and the guide openings. Lower it into place without forcing it or pinching cables.
3. Confirm that the lid clears the linkage, pin and filament path. If anything binds or rubs, remove the lid and correct the fit before operation.

**Optional:** RXFA V3.2 can be used without the top lid.

![V3.2 printed geometry: exploded optional top lid](CAD-Views/lid-exploded.png)

![V3.2 printed geometry: lid installed](CAD-Views/lid-installed.png)

## Final checks

Supervise initial operation. Calibrate the servo with the linkage disconnected first, check the sensors with filament, and verify free movement before loading. The original V3 reference cards remain unchanged.
