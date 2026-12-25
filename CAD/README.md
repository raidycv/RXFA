# RXFA V3 CAD

[Download the complete CAD ZIP](RXFA-V3-CAD.zip). Extract it to obtain the full named STEP assembly plus eight individual STEP bodies. The full assembly contains 50 solids and four functional groups (enclosure, frame/path, drive/carriage, servo/linkage). The original face and solid colors are retained. STEP has geometry and assembly structure, not the authoring application's parametric feature history.

The BMG idler dowel is Ø3 × 30 mm with the original 0.3 mm end chamfer, extended upward from its original seated position; the upper tip protrudes approximately 3.8 mm from the carriage. Static intersection checks found no new overlap with surrounding modeled parts. Physical fit and servo travel still require verification. The imported main-frame STEP had a topology defect; coincident faces were unified without changing its bounding dimensions (volume change approximately 0.0024 mm³). All eight individual STEP bodies re-import as valid solids, and all eight STL meshes have paired triangle edges after removing degenerate facets.

[Printed parts](../STL/) · [Assembly](../Assembly/) · [Hardware](../Hardware/)
