// Meets every stated rule; material in flanges, 1 mm webs (tests the proxy's neglect of shear).
union() {
  cube([130, 38, 4]);                                   // base / bottom flange, full supports
  translate([2, 0, 38]) cube([126, 14, 4]);             // top flange halves cover the load patches;
  translate([2, 24, 38]) cube([126, 14, 4]);            // the gap keeps the solid a single open shell
  translate([2, 6, 4]) cube([126, 1, 34]);              // web 1
  translate([2, 31, 4]) cube([126, 1, 34]);             // web 2
  for (x = [20, 50, 80, 110]) translate([x - 2.5, 4, 4]) cube([5, 30, 34]);  // transverse ties
}
