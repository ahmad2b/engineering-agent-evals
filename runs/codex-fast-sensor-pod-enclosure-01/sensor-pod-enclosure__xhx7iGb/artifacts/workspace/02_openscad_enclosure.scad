// Board origin at outline center; enclosure bottom outer face at Z=0.
// Sources: 01_kicad_export.json, 01_kicad_mechanical_map.csv, mechanical_requirements.json, connector_keepouts.csv.
$fn = 96;
enclosure = [100.0, 68.0, 18.8];
board = [86.0, 54.0, 1.6];
wall = 3.0;
base_thickness = 3.0;
lid_thickness = 3.0;
board_bottom_z = 5.0;
standoff_height = 2.0;
standoff_od = 7.2;
standoff_bore = 3.4;
mounting_axes = [[-36.0, -22.0], [36.0, -22.0], [-36.0, 22.0], [36.0, 22.0]];
aperture_cutters = [[[-50.5, -6.5, 5.899999999999999], [4.0, 13.0, 6.0]], [[46.5, -25.0, 6.1], [4.0, 18.0, 4.0]]];
join_overlap = 0.02;

module shell() {
    difference() {
        translate([-enclosure[0]/2, -enclosure[1]/2, 0])
            cube(enclosure);
        translate([-enclosure[0]/2+wall, -enclosure[1]/2+wall, base_thickness])
            cube([enclosure[0]-2*wall, enclosure[1]-2*wall,
                  enclosure[2]-base_thickness-lid_thickness]);
    }
}

module standoff(axis) {
    translate([axis[0], axis[1], base_thickness-join_overlap])
        cylinder(d=standoff_od, h=standoff_height+join_overlap);
}

difference() {
    union() {
        shell();
        for (axis = mounting_axes) standoff(axis);
    }
    for (axis = mounting_axes)
        translate([axis[0], axis[1], base_thickness])
            cylinder(d=standoff_bore, h=board_bottom_z-base_thickness+join_overlap);
    for (cutter = aperture_cutters)
        translate(cutter[0]) cube(cutter[1]);
}
