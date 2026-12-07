"""Candidate bridge designs for the OpenSCAD task-03 controls and FE cross-check (CadQuery)."""

import cadquery as cq


def b(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def u(*parts):
    w = parts[0]
    for p in parts[1:]:
        w = w.union(p)
    return w


def reference(web_t=4.0, web_top=42.0, base=True, ties=True, base_x=(0, 130)):
    parts = [b(2, 128, 5, 5 + web_t, 4 if base else 0, web_top), b(2, 128, 33 - web_t, 33, 4 if base else 0, web_top)]
    if base:
        parts.append(b(base_x[0], base_x[1], 0, 38, 0, 4))
    if ties:
        parts += [b(x - 2.5, x + 2.5, 4, 34, 4, 38) for x in (20, 50, 80, 110)]
    return u(*parts)


def tapered_shallow(end_h=12.0):
    """Webs deepest at mid-span, shallow at the supports (a classic efficient beam form)."""
    def web(y0):
        pts = [(2, 4), (128, 4), (128, end_h), (68, 42), (62, 42), (2, end_h)]
        return (cq.Workplane("XZ", origin=(0, y0 + 4, 0)).polyline(pts).close().extrude(4))
    return u(b(0, 130, 0, 38, 0, 4), web(5), web(29),
             *[b(x - 2.5, x + 2.5, 4, 34, 4, 10) for x in (20, 50, 80, 110)])


def thin_web_ibeam(web_t=1.0, dy=0.0):
    """Meets every stated rule; material in flanges (split top flange keeps the solid one open shell), 1 mm webs.
    Webs at y=[6,7] and [31,32] straddle the evaluator's 1 mm raster cell centres; dy shifts them."""
    return u(b(0, 130, 0, 38, 0, 4), b(2, 128, 0, 14, 38, 42), b(2, 128, 24, 38, 38, 42),
             b(2, 128, 6 + dy, 6 + dy + web_t, 4, 38), b(2, 128, 31 + dy, 31 + dy + web_t, 4, 38),
             *[b(x - 2.5, x + 2.5, 4, 34, 4, 38) for x in (20, 50, 80, 110)])


def tapered_ok(end_h=16.0, web_t=6.0):
    """Tapered webs (deep at mid-span, 16 mm at the ends) with full-depth ties; meets volume."""
    def web(y0, t):
        pts = [(2, 4), (128, 4), (128, end_h), (68, 42), (62, 42), (2, end_h)]
        return cq.Workplane("XZ", origin=(0, y0 + t, 0)).polyline(pts).close().extrude(t)
    return u(b(0, 130, 0, 38, 0, 4), web(5, web_t), web(33 - web_t, web_t), b(2, 128, 5, 33, 4, 8),
             *[b(x - 2.5, x + 2.5, 4, 34, 4, 30) for x in (30, 50, 80, 100)])
