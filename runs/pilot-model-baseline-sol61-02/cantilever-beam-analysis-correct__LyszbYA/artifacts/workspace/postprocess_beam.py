#!/usr/bin/env python3
"""Parse B32R cantilever results in N, mm, MPa.

The first eight stress records are the expanded brick's 2x2x2 Gauss
points. Opposite-y point pairs are (1,5)/(3,7) at the near x station
and (2,6)/(4,8) at the far station. Half the difference of their mean
Sxx values isolates bending. Multiplication by sqrt(3) extrapolates
from y=+/-h/(2*sqrt(3)) to the section surface. Linear extrapolation
along x then recovers the root extreme-fibre bending stress.
"""
import argparse
import math
from pathlib import Path


def model_geometry(path):
    nodes, elements = {}, {}
    mode = None
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith('**'):
            continue
        if line.startswith('*'):
            keyword = line.split(',')[0].upper()
            mode = keyword if keyword in ('*NODE', '*ELEMENT') else None
            if keyword == '*ELEMENT' and 'TYPE=B32R' not in line.upper().replace(' ', ''):
                raise ValueError('Stress recovery requires B32R elements')
            continue
        fields = [v.strip() for v in line.split(',')]
        if mode == '*NODE':
            nodes[int(fields[0])] = tuple(map(float, fields[1:4]))
        elif mode == '*ELEMENT':
            elements[int(fields[0])] = tuple(map(int, fields[1:4]))
    start, middle, end = elements[1]
    x0, xm, x1 = (nodes[n][0] for n in (start, middle, end))
    if not (x0 == 0 and x1 > x0 and math.isclose(xm, (x0 + x1) / 2)):
        raise ValueError('Expected element 1 at fixed x=0 with a centred middle node')
    return x0, x1


def parse_dat(path):
    uy, stresses, mode = None, {}, None
    for line in path.read_text().splitlines():
        lower = line.lower()
        if 'displacements (' in lower:
            mode = 'u'
            continue
        if 'stresses (' in lower:
            mode = 's'
            stresses = {}
            continue
        fields = line.split()
        try:
            if mode == 'u' and len(fields) == 4 and int(fields[0]) == 2:
                uy = float(fields[2].replace('D', 'E'))
            elif mode == 's' and len(fields) == 8 and int(fields[0]) == 1:
                stresses[int(fields[1])] = float(fields[2].replace('D', 'E'))
        except ValueError:
            mode = None
    if uy is None or not all(i in stresses for i in range(1, 9)):
        raise ValueError('Missing tip displacement or element-1 Gauss stresses')
    return uy, stresses


def main():
    base = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inp', type=Path, default=base / 'beam.inp')
    parser.add_argument('--dat', type=Path, default=base / 'beam.dat')
    parser.add_argument('--summary', type=Path, default=base / 'summary.txt')
    args = parser.parse_args()
    x0, x1 = model_geometry(args.inp)
    uy, s = parse_dat(args.dat)
    q = 1 / math.sqrt(3)
    xa = x0 + (x1 - x0) * (1 - q) / 2
    xb = x0 + (x1 - x0) * (1 + q) / 2
    near = math.sqrt(3) * ((s[3] + s[7]) - (s[1] + s[5])) / 4
    far = math.sqrt(3) * ((s[4] + s[8]) - (s[2] + s[6])) / 4
    root_stress = abs(near - xa * (far - near) / (xb - xa))
    result = f'{uy:.9g}, {root_stress:.9g}\n'
    args.summary.write_text(result)
    print(result, end='')


if __name__ == '__main__':
    main()
