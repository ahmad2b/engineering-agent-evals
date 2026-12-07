// Cable-tray bridge for the documented vertical bending load case.
length = 130;
width = 38;
depth = 45;
flange = 5.03675;
web = 1.02;
web_center_y = 19.25;
end_run = 4.9;
shoe = 2.5;

// Extrude an X-Z outline across Y, starting at y_min.
module across_width(outline, y_min, breadth) {
    translate([0, y_min + breadth, 0])
        rotate([90, 0, 0])
            linear_extrude(height = breadth)
                polygon(outline);
}

module bridge() {
    intersection() {
        union() {
            // Ease the bottom flange into the full-width support shoes.
            across_width([
                [0, 0], [length, 0], [length, shoe],
                [length - end_run, flange], [end_run, flange], [0, shoe]
            ], 0, width);

            translate([0, web_center_y - web / 2, 0])
                cube([length, web, depth]);
            translate([0, 0, depth - flange])
                cube([length, width, flange]);
        }

        // Bevel the deck ends and bring the web down into the shoes.
        across_width([
            [0, 0], [length, 0], [length, shoe],
            [length - end_run, depth], [end_run, depth], [0, shoe]
        ], 0, width);
    }
}

bridge();
