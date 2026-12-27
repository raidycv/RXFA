# RXFA CAD

## Current hardware: V3.2

[Download V3.2 CAD ZIP](RXFA-V3.2-CAD.zip) · [Named STEP assembly](V3.2/RXFA-V3.2-Named-Assembly.step). Both mount variants, the two magnets per unit and optional lid are included. Every existing printed part has been slightly revised from V3. The supplied V3.2 Shapr3D geometry and assembly relationships were preserved during file cleanup; only labels were cleaned. The empty group and both lid bodies remain in their original assembly grouping. Use the matching [V3.2 printable files](../STL/V3.2/) or export the selected mount parts individually from STEP for slicing.

## Previous V3 hardware

[Download the complete CAD ZIP](RXFA-V3-CAD.zip). Extract it to obtain the full named STEP assembly plus eight individual STEP bodies. The full assembly contains 50 solids and four functional groups (enclosure, frame/path, drive/carriage, servo/linkage). The original face and solid colors are retained. STEP has geometry and assembly structure, not the authoring application's parametric feature history.

The BMG idler dowel is Ø3 × 30 mm with the original 0.3 mm end chamfer, extended upward from its original seated position; the upper tip protrudes approximately 3.8 mm from the carriage. Static intersection checks found no new overlap with surrounding modeled parts. Physical fit and servo travel still require verification. The imported main-frame STEP had a topology defect; coincident faces were unified without changing its bounding dimensions (volume change approximately 0.0024 mm³). All eight individual STEP bodies re-import as valid solids, and all eight STL meshes have paired triangle edges after removing degenerate facets.

[Printed parts](../STL/) · [Assembly](../Assembly/) · [Hardware](../Hardware/)
