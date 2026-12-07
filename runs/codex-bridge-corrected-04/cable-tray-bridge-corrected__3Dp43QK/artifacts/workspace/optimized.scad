// Cable-tray bridge for the 130 x 38 x 45 mm envelope.
// Dimensions are in millimetres. Model one quarter and mirror it about
// the longitudinal and transverse centre planes.

bridge_length = 130;
bridge_width = 38;
bridge_height = 45;

half_width = bridge_width / 2;
rail_center_y = 7;
rail_flange_width = 15;
rail_base_width = 15;
floor_thickness = 2;

stations = [0, 12, 43, bridge_length / 2];
lower_flange = [2, 2.5, 4.5];
upper_flange = [2, 2.5, 4.5];
web_width = [6, 4.5, 3.5];

// [length, thickness, half-width] of the two steps under each rail.
support_steps = [[5, 10, 5], [9, 6, 7]];

module quarter_bridge() {
    union() {
        for (step = support_steps) {
            translate([0, rail_center_y - step[2], 0])
                cube([step[0], 2 * step[2], step[1]]);
        }

        for (i = [0 : len(stations) - 2]) {
            x = stations[i];
            length = stations[i + 1] - x;
            lower = lower_flange[i];
            upper = upper_flange[i];
            web = web_width[i];

            translate([x, 0, 0])
                cube([length, rail_base_width, lower]);
            if (rail_base_width < half_width)
                translate([x, rail_base_width, 0])
                    cube([length, half_width - rail_base_width,
                          min(lower, floor_thickness)]);

            translate([x, rail_center_y - web / 2, lower])
                cube([length, web, bridge_height - lower - upper]);
            translate([x, 0, bridge_height - upper])
                cube([length, rail_flange_width, upper]);
        }
    }
}

module left_half() {
    quarter_bridge();
    translate([0, bridge_width, 0])
        mirror([0, 1, 0]) quarter_bridge();
}

union() {
    left_half();
    translate([bridge_length, 0, 0])
        mirror([1, 0, 0]) left_half();
}
