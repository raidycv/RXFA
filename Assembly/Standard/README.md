# RXFA • Standard

[Parts and quantities](../../Hardware/README.md#standard) · [Print files](../../STL/Standard/) · [STEP assembly](../../CAD/Standard/RXFA-Standard-Version.step) · [Overview](Assembly-Overview.png)

Print one of each of the seven parts in millimeters. Orient each part in your slicer. Keep the frame, carriage, crank and link from this version together.

![Standard parts](Parts-Guide.png)

## Check the link before printing


The main assembly keeps the uploaded link shape. With a 6 mm follower, the static overlap in this pose is approximately 0.59 mm³. Check the crank angle before applying power. A different pose may change this overlap.

The [optional trial link](../../Optional/Standard/) has a local relief around the illustrated follower position with 0.15 mm radial clearance. It has only been checked at this position. The extra clearance may change the grip, release point and lost motion. Check the entire stroke by hand before calibrating the servo. Stop if the follower binds, slips past the drive surface or fails to return.


Choose one link. The trial part replaces the regular slotted link. Turn the mechanism by hand with power off before connecting the servo.

## Assembly sequence

Twist the spring into the frame hole until it stays in place on its own, then install the carriage. The loose 3.5 mm ball operates the sensor. The 3 × 6 × 2.5 mm bearing fits the crank. The needle bearings go inside the BMG idler.

### 1. Mount the stepper motor

![Mount the stepper motor](01-Mount-the-stepper-motor.png)

### 2. Fit the drive gear and servo

![Fit the drive gear and servo](02-Fit-the-drive-gear-and-servo.png)

### 3. Seat the self lubricating bushings

![Seat the self lubricating bushings](03-Seat-the-self-lubricating-bushings.png)

### 4. Build the idler carriage

![Build the idler carriage](04-Build-the-idler-carriage.png)

### 5. Twist in the spring first

![Twist in the spring first](05-Twist-in-the-spring-first.png)

### 6. Assemble the filament sensor

![Assemble the filament sensor](06-Assemble-the-filament-sensor.png)

### 7. Mount both filament guides

![Mount both filament guides](07-Mount-both-filament-guides.png)

### 8. Fit the servo crank

![Fit the servo crank](08-Fit-the-servo-crank.png)

### 9. Check the follower and link

![Check the follower and link](09-Check-the-follower-and-link.png)

### 10. Check travel and fit the enclosure

![Check travel and fit the enclosure](10-Check-travel-and-fit-the-enclosure.png)

[Continue to Klipper setup](../../Klipper/)
