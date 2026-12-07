"""3D linear-elastic FE cross-check of the task-03 beam-theory proxy.

Same load case as the task: E=2000 N/mm^2, nu=0.3; simple supports along x=2 and x=128 on
the z=0 underside; 100 N downward split over the two top load patches (x=62..68,
y=5..9 and 29..33, z>=40). Quadratic tetrahedra (C3D10) meshed with gmsh, solved with
CalculiX 2.21 in a Docker container named ccxbox (Ubuntu 24.04 package).

Reported deflection = mean downward displacement of the loaded nodes; stiffness = 100 N / that.

Usage: python fe_check.py <work dir> [mesh size mm]
Also importable: mesh(step, h), mesh_stl(stl, h), solve(name, nodes, tets, workdir, h).
"""

import subprocess
import sys
from pathlib import Path

import cadquery as cq
import gmsh
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from designs import reference, tapered_ok, thin_web_ibeam  # noqa: E402

H = 2.0  # default mesh size, mm


def designs():
    return {
        "reference": reference(),
        "webs_5mm": reference(5.0),
        "thin_web_ibeam": thin_web_ibeam(1.0),
        "tapered_end16": tapered_ok(16.0),
    }


def mesh(step, size):
    gmsh.initialize()
    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.model.occ.importShapes(str(step))
    gmsh.model.occ.synchronize()
    gmsh.option.setNumber("Mesh.MeshSizeMax", size)
    gmsh.option.setNumber("Mesh.ElementOrder", 2)
    gmsh.model.mesh.generate(3)
    tags, coords, _ = gmsh.model.mesh.getNodes()
    nodes = dict(zip(tags.astype(int), coords.reshape(-1, 3)))
    etypes, etags, enodes = gmsh.model.mesh.getElements(3)
    tets = []
    for et, en in zip(etypes, enodes):
        if et == 11:  # 10-node tetrahedron
            tets = en.astype(int).reshape(-1, 10)
    gmsh.finalize()
    return nodes, tets


def mesh_stl(stl, size):
    """Volume-mesh a closed, planar-faceted STL (e.g. an OpenSCAD export) with gmsh."""
    import math
    gmsh.initialize()
    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.merge(str(stl))
    gmsh.model.mesh.classifySurfaces(20 * math.pi / 180, True, True, math.pi)
    gmsh.model.mesh.createGeometry()
    surfaces = [e[1] for e in gmsh.model.getEntities(2)]
    loop = gmsh.model.geo.addSurfaceLoop(surfaces)
    gmsh.model.geo.addVolume([loop])
    gmsh.model.geo.synchronize()
    gmsh.option.setNumber("Mesh.MeshSizeMax", size)
    gmsh.option.setNumber("Mesh.ElementOrder", 2)
    gmsh.model.mesh.generate(3)
    tags, coords, _ = gmsh.model.mesh.getNodes()
    nodes = dict(zip(tags.astype(int), coords.reshape(-1, 3)))
    tets = []
    for et, en in zip(*gmsh.model.mesh.getElements(3)[::2]):
        if et == 11:
            tets = en.astype(int).reshape(-1, 10)
    gmsh.finalize()
    return nodes, tets


def solve(name, nodes, tets, workdir, h=H, container="ccxbox"):
    """Write, run (CalculiX in a container) and read one case; returns (deflection mm, nodes, tets)."""
    inp = Path(workdir) / f"{name}.inp"
    nn, ne, _ = write_inp(inp, nodes, tets, h)
    subprocess.run(["docker", "cp", str(inp), f"{container}:/w/"], check=True, capture_output=True)
    subprocess.run(["docker", "exec", "-w", "/w", container, "bash", "-c", f"ccx {name} > {name}.log 2>&1"], check=True)
    dat = subprocess.run(["docker", "exec", container, "cat", f"/w/{name}.dat"], capture_output=True, text=True).stdout
    uz = [float(l.split()[3]) for l in dat.splitlines() if len(l.split()) == 4 and l.split()[0].isdigit()]
    return -float(np.mean(uz)), nn, ne


def write_inp(path, nodes, tets, h=H):
    gmsh_to_ccx = [0, 1, 2, 3, 4, 5, 6, 7, 9, 8]  # edge-node order differs between gmsh and CalculiX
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
            f.write(f"{i}," + ",".join(str(t[j]) for j in gmsh_to_ccx) + "\n")
        for name, ids in (("SUP1", sup1), ("SUP2", sup2), ("LOAD", load)):
            f.write(f"*NSET,NSET={name}\n" + "\n".join(map(str, ids)) + "\n")
        f.write(f"*NSET,NSET=PIN\n{sup1[0]}\n")
        f.write("*MATERIAL,NAME=M\n*ELASTIC\n2000.,0.3\n*SOLID SECTION,ELSET=EALL,MATERIAL=M\n")
        f.write("*STEP\n*STATIC\n*BOUNDARY\nSUP1,3,3\nSUP2,3,3\nSUP1,2,2\nPIN,1,1\n")
        f.write("*CLOAD\n" + "".join(f"{n},3,{-100.0 / len(load):.8f}\n" for n in load))
        f.write("*NODE PRINT,NSET=LOAD\nU\n*END STEP\n")
    return len(used), len(tets), len(load)


def main():
    work = Path(sys.argv[1])
    h = float(sys.argv[2]) if len(sys.argv) > 2 else H
    work.mkdir(parents=True, exist_ok=True)
    print(f"mesh size {h} mm")
    print(f"{'design':16s} {'nodes':>7s} {'tets':>7s} {'FE deflection mm':>17s} {'FE stiffness N/mm':>18s}")
    for name, shape in designs().items():
        step = work / f"{name}.step"
        cq.exporters.export(shape, str(step))
        nodes, tets = mesh(step, h)
        d, nn, ne = solve(name, nodes, tets, work, h)
        print(f"{name:16s} {nn:7d} {ne:7d} {d:17.4f} {100.0 / d:18.1f}")


if __name__ == "__main__":
    main()
