"""Scripted (no-model) Inspect solver: writes a fixed SCAD design and exports it with OpenSCAD.

Run: inspect eval inspect_harbor/harbor -T path=<task> --solver agents/inspect_scripted.py@scripted_design \
     -S design=tapered_end16 --model mockllm/model
"""
import json
from pathlib import Path

from inspect_ai.solver import Generate, TaskState, solver
from inspect_ai.util import sandbox

DESK = "/home/user/Desktop"


@solver
def scripted_design(design: str = "tapered_end16"):
    async def solve(state: TaskState, generate: Generate) -> TaskState:
        scad = (Path(__file__).parent / f"{design}.scad").read_text()
        await sandbox().write_file(f"{DESK}/optimized.scad", scad)
        res = await sandbox().exec(["openscad", "-o", f"{DESK}/optimized.stl", f"{DESK}/optimized.scad"])
        summary = {"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": "EWQSCAD03",
                   "design": f"scripted design {design}"}
        await sandbox().write_file(f"{DESK}/design_summary.json", json.dumps(summary))
        state.metadata["openscad_exit"] = res.returncode
        return state
    return solve
