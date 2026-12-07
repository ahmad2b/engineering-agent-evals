// Tapered webs: 42 mm deep at mid-span, 16 mm at the ends (a common efficient beam form).
module web(y0, t) translate([0, y0 + t, 0]) rotate([90, 0, 0]) linear_extrude(t)
  polygon([[2, 4], [128, 4], [128, 16], [68, 42], [62, 42], [2, 16]]);
union() {
  cube([130, 38, 4]);
  web(5, 6); web(27, 6);
  translate([2, 5, 4]) cube([126, 28, 4]);
  for (x = [30, 50, 80, 100]) translate([x - 2.5, 4, 4]) cube([5, 30, 26]);
}
