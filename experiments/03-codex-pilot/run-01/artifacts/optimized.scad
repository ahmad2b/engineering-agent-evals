// Two side-access cable bays share a continuous longitudinal web.
// The flanges are full-width across the sampled span and at both load patches.
bridge_length = 130;
bridge_width = 38;
bridge_height = 45;
flange_thickness = 5;
web_thickness = 1.25;
end_transition = 4.8;
end_thickness = 0.6;
span_end = bridge_length - end_transition;

module extrude_xz(profile, y_min, width) {
    translate([0, y_min + width, 0])
        rotate([90, 0, 0])
            linear_extrude(height = width)
                polygon(profile);
}

union() {
    // The entire underside stays at z = 0 through both support zones.
    extrude_xz([
        [0, 0], [bridge_length, 0],
        [bridge_length, end_thickness], [span_end, flange_thickness],
        [end_transition, flange_thickness], [0, end_thickness]
    ], 0, bridge_width);

    // The web tapers into each support end and overlaps both flanges.
    extrude_xz([
        [0, 0], [bridge_length, 0],
        [bridge_length, end_thickness], [span_end, bridge_height],
        [end_transition, bridge_height], [0, end_thickness]
    ], (bridge_width - web_thickness) / 2, web_thickness);

    translate([end_transition, 0, bridge_height - flange_thickness])
        cube([span_end - end_transition, bridge_width, flange_thickness]);
}
