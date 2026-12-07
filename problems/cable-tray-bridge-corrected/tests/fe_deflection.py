"""3D linear-elastic FE centre deflection of a submitted bridge STL (instrument for cable-tray-bridge-corrected).

Load case from tests/parameters.json (the authoritative source): E, nu, line supports on the z=0 underside,
the centre load split equally over the nodes of the top load patches, and the mid-span measurement band.
Mesh: TetGen on the STL surface, made quadratic (C3D10) by adding straight-edge midside nodes.
Solver: CalculiX `ccx` on PATH. Reported: mean downward displacement of the underside at mid-span (x=65+-1, z=0; global beam deflection)
and of the loaded nodes (includes local indentation under the patches).

Usage: python3 fe_deflection.py <stl> <work dir> [max tet volume mm^3]
Prints one JSON object.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import tetgen
import trimesh


def mesh(stl, max_volume):
    surface = trimesh.load_mesh(str(stl), file_type="stl", process=True)
    tg = tetgen.TetGen(np.asarray(surface.vertices, dtype=float), np.asarray(surface.faces, dtype=np.int32))
    nodes, tets = tg.tetrahedralize(order=1, mindihedral=10, minratio=1.5, fixedvolume=True, maxvolume=max_volume)[:2]
    a, b, c, d = (nodes[tets[:, i]] for i in range(4))
    volume = float(np.abs(np.einsum("ij,ij->i", b - a, np.cross(c - a, d - a))).sum() / 6.0)
    # Quadratic tets: midside nodes in CalculiX C3D10 order (1-2, 2-3, 3-1, 1-4, 2-4, 3-4).
    edges = {}
    pts = [tuple(p) for p in nodes]
    quad = []
    for t in tets:
        mids = []
        for a, b in ((0, 1), (1, 2), (2, 0), (0, 3), (1, 3), (2, 3)):
            key = (min(t[a], t[b]), max(t[a], t[b]))
            if key not in edges:
                edges[key] = len(pts)
                pts.append(tuple((nodes[t[a]] + nodes[t[b]]) / 2))
            mids.append(edges[key])
        quad.append(list(t) + mids)
    return np.array(pts), np.array(quad), volume


PARAMS = json.loads((Path(__file__).resolve().with_name("parameters.json")).read_text())


def run(stl, work, max_volume=4.0, p=PARAMS):
    work = Path(work)
    work.mkdir(parents=True, exist_ok=True)
    xyz, tets, volume = mesh(stl, max_volume)
    # Support line nodes: underside within 1 mm of x=2 / x=128 (a line support needs some width on a mesh).
    z0 = np.isclose(xyz[:, 2], 0.0, atol=1e-6)
    s1, s2 = p["support_x_mm"]
    sup1 = np.where(z0 & (np.abs(xyz[:, 0] - s1) <= p["support_band_mm"]))[0]
    sup2 = np.where(z0 & (np.abs(xyz[:, 0] - s2) <= p["support_band_mm"]))[0]
    load = []
    x0, x1 = p["load_patch_x_mm"]
    for y0, y1 in p["load_patch_y_mm"]:
        patch = (xyz[:, 0] >= x0) & (xyz[:, 0] <= x1) & (xyz[:, 1] >= y0) & (xyz[:, 1] <= y1) & (xyz[:, 2] >= p["min_load_surface_z_mm"] - 1e-6)
        if patch.any():
            top = xyz[patch, 2].max()
            load += list(np.where(patch & np.isclose(xyz[:, 2], top, atol=1e-6))[0])
    mid = np.where(z0 & (np.abs(xyz[:, 0] - p["midspan_x_mm"]) <= p["midspan_band_mm"]))[0]  # underside at mid-span: global beam deflection
    if len(sup1) == 0 or len(sup2) == 0 or len(load) == 0 or len(mid) == 0:
        return {"status": "unmeasured", "reason": "no support or load-patch nodes found", "volume_mm3": volume}
    inp = work / "fe.inp"
    with open(inp, "w") as f:
        f.write("*NODE\n" + "".join(f"{i + 1},{p[0]:.6f},{p[1]:.6f},{p[2]:.6f}\n" for i, p in enumerate(xyz)))
        f.write("*ELEMENT,TYPE=C3D10,ELSET=EALL\n" + "".join(f"{i + 1}," + ",".join(str(n + 1) for n in t) + "\n" for i, t in enumerate(tets)))
        for name, ids in (("SUP1", sup1), ("SUP2", sup2), ("LOAD", load), ("MID", mid)):
            f.write(f"*NSET,NSET={name}\n" + "\n".join(str(i + 1) for i in ids) + "\n")
        f.write(f"*NSET,NSET=PIN\n{sup1[0] + 1}\n")
        f.write(f"*MATERIAL,NAME=M\n*ELASTIC\n{p['youngs_modulus_mpa']},{p['poisson_ratio']}\n*SOLID SECTION,ELSET=EALL,MATERIAL=M\n")
        f.write("*STEP\n*STATIC\n*BOUNDARY\nSUP1,3,3\nSUP2,3,3\nSUP1,2,2\nPIN,1,1\n")
        f.write("*CLOAD\n" + "".join(f"{i + 1},3,{-p['center_load_n'] / len(load):.8f}\n" for i in load))
        f.write("*NODE PRINT,NSET=LOAD\nU\n*NODE PRINT,NSET=MID\nU\n*END STEP\n")
    proc = subprocess.run(["ccx", "fe"], cwd=work, capture_output=True, text=True)
    dat = (work / "fe.dat").read_text() if (work / "fe.dat").exists() else ""
    blocks = dat.split("displacements")[1:]
    def mean_uz(block):
        vals = [float(l.split()[3]) for l in block.splitlines() if len(l.split()) == 4 and l.split()[0].isdigit()]
        return -float(np.mean(vals)) if vals else None
    if proc.returncode != 0 or len(blocks) < 2:
        return {"status": "unmeasured", "reason": f"ccx failed (exit {proc.returncode})", "volume_mm3": volume}
    d_load, d_mid = mean_uz(blocks[0]), mean_uz(blocks[1])
    return {"status": "measured", "midspan_deflection_mm": d_mid, "load_patch_deflection_mm": d_load,
            "midspan_stiffness_n_per_mm": p["center_load_n"] / d_mid, "volume_mm3": volume,
            "nodes": int(len(xyz)), "elements": int(len(tets)), "max_tet_volume_mm3": max_volume,
            "method": "TetGen C3D10 (straight-edge midside), CalculiX linear static"}


if __name__ == "__main__":
    print(json.dumps(run(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 4.0)))
