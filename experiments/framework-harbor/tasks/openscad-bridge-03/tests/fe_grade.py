"""Independent 3D linear-elastic FE check of a submitted bridge STL (CalculiX + gmsh).

Adapted from experiments/02-openscad-bridge/fe_check.py: same load case and boundary
conditions, but meshes the agent's STL directly and runs ccx inside the verifier container.
Linear elastic, C3D10, 2 mm max element size. Not certification.

Usage: python3 fe_grade.py <stl> <work dir>   -> prints JSON {"fe_deflection_mm": ..., ...}
"""

import json
import math
import subprocess
import sys
from pathlib import Path

import gmsh
import numpy as np

H = 2.0
GMSH_TO_CCX = [0, 1, 2, 3, 4, 5, 6, 7, 9, 8]


def mesh_stl(stl, size):
    gmsh.initialize()
    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.merge(str(stl))
    gmsh.model.mesh.classifySurfaces(20 * math.pi / 180, True, True, math.pi)
    gmsh.model.mesh.createGeometry()
    loop = gmsh.model.geo.addSurfaceLoop([e[1] for e in gmsh.model.getEntities(2)])
    gmsh.model.geo.addVolume([loop])
    gmsh.model.geo.synchronize()
    gmsh.option.setNumber("Mesh.MeshSizeMax", size)
    gmsh.option.setNumber("Mesh.ElementOrder", 2)
    gmsh.model.mesh.generate(3)
    tags, coords, _ = gmsh.model.mesh.getNodes()
    nodes = dict(zip(tags.astype(int), coords.reshape(-1, 3)))
    tets = []
    etypes, _, enodes = gmsh.model.mesh.getElements(3)
    for et, en in zip(etypes, enodes):
        if et == 11:
            tets = en.astype(int).reshape(-1, 10)
    gmsh.finalize()
    return nodes, tets


def write_inp(path, nodes, tets, h):
    used = np.unique(tets)
    xyz = np.array([nodes[n] for n in used])
    tol = 0.26
    sup1 = [n for n, p in zip(used, xyz) if abs(p[2]) < 1e-6 and abs(p[0] - 2.0) < tol + h / 2]
    sup2 = [n for n, p in zip(used, xyz) if abs(p[2]) < 1e-6 and abs(p[0] - 128.0) < tol + h / 2]
    top_z = xyz[:, 2].max()
    load = [n for n, p in zip(used, xyz) if p[2] > top_z - 1e-6 and 62 <= p[0] <= 68
            and (5 <= p[1] <= 9 or 29 <= p[1] <= 33)]
    if not (sup1 and sup2 and load):
        raise RuntimeError("could not find support or load nodes")
    with open(path, "w") as f:
        f.write("*NODE\n")
        for n, p in zip(used, xyz):
            f.write(f"{n},{p[0]:.6f},{p[1]:.6f},{p[2]:.6f}\n")
        f.write("*ELEMENT,TYPE=C3D10,ELSET=EALL\n")
        for i, t in enumerate(tets, 1):
            f.write(f"{i}," + ",".join(str(t[j]) for j in GMSH_TO_CCX) + "\n")
        for name, ids in (("SUP1", sup1), ("SUP2", sup2), ("LOAD", load)):
            f.write(f"*NSET,NSET={name}\n" + "\n".join(map(str, ids)) + "\n")
        f.write(f"*NSET,NSET=PIN\n{sup1[0]}\n")
        f.write("*MATERIAL,NAME=M\n*ELASTIC\n2000.,0.3\n*SOLID SECTION,ELSET=EALL,MATERIAL=M\n")
        f.write("*STEP\n*STATIC\n*BOUNDARY\nSUP1,3,3\nSUP2,3,3\nSUP1,2,2\nPIN,1,1\n")
        f.write("*CLOAD\n" + "".join(f"{n},3,{-100.0 / len(load):.8f}\n" for n in load))
        f.write("*NODE PRINT,NSET=LOAD\nU\n*END STEP\n")
    return len(used), len(tets)


def main():
    stl, work = Path(sys.argv[1]), Path(sys.argv[2])
    work.mkdir(parents=True, exist_ok=True)
    nodes, tets = mesh_stl(stl, H)
    nn, ne = write_inp(work / "fe.inp", nodes, tets, H)
    subprocess.run("ccx fe > fe.log 2>&1", shell=True, cwd=work, check=True, timeout=400)
    dat = (work / "fe.dat").read_text()
    uz = [float(l.split()[3]) for l in dat.splitlines() if len(l.split()) == 4 and l.split()[0].isdigit()]
    d = -float(np.mean(uz))
    print(json.dumps({"fe_deflection_mm": d, "fe_stiffness_n_per_mm": 100.0 / d, "fe_nodes": nn,
                      "fe_elements": ne, "fe_mesh_mm": H, "solver": "CalculiX 2.21 C3D10"}))


if __name__ == "__main__":
    main()
