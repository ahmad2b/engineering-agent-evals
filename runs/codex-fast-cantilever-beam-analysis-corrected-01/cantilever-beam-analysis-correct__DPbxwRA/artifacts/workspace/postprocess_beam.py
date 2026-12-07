#!/usr/bin/env python3
"""Write node 2 UY (mm) and fixed-end bending stress (MPa) for beam.inp."""

from math import prod, sqrt
from pathlib import Path


def read_results(dat_path):
    tip_uy = None
    axial_stresses = {}
    table = None
    for line in dat_path.read_text().splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == "displacements" and "TIP" in fields:
            table = "tip"
        elif fields[0] == "stresses" and "ROOT_ELEMENT" in fields:
            table = "root"
            axial_stresses.clear()
        elif fields[0].isdigit():
            if table == "tip" and len(fields) == 4 and int(fields[0]) == 2:
                tip_uy = float(fields[2])
            elif table == "root" and len(fields) == 8 and int(fields[0]) == 1:
                axial_stresses[int(fields[1])] = float(fields[2])
        else:
            table = None

    if tip_uy is None or axial_stresses.keys() != set(range(1, 28)):
        raise ValueError(f"{dat_path} must contain node 2 UY and all 27 element 1 stresses")
    return tip_uy, axial_stresses


def root_bending_stress(axial_stresses):
    points = (-sqrt(3 / 5), 0.0, sqrt(3 / 5))
    weights = (5 / 9, 8 / 9, 5 / 9)
    stress_by_station = []
    for along in range(3):
        # The expanded B32 solid numbers Gauss points with the span first,
        # then the section's Y direction, then its Z direction.
        weighted_stress = sum(
            wy * wz * y * axial_stresses[1 + along + 3 * iy + 9 * iz]
            for iz, wz in enumerate(weights)
            for iy, (y, wy) in enumerate(zip(points, weights))
        )
        # Integrate y*SXX over the rectangular section and divide by b*h^2/6.
        # The width and depth cancel, leaving a factor of (b*h^2/8)/(b*h^2/6).
        stress_by_station.append(0.75 * weighted_stress)

    # Extrapolate the bending stress to the root at span coordinate -1.
    return abs(sum(
        stress * prod((-1 - other) / (point - other) for other in points if other != point)
        for point, stress in zip(points, stress_by_station)
    ))


def main():
    directory = Path(__file__).resolve().parent
    tip_uy, axial_stresses = read_results(directory / "beam.dat")
    max_stress = root_bending_stress(axial_stresses)
    (directory / "summary.txt").write_text(f"{tip_uy:.7f}, {max_stress:.5f}\n")


if __name__ == "__main__":
    main()
