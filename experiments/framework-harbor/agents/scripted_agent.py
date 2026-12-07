"""Scripted (no-model) Harbor agent for the OpenSCAD bridge port.

Plays back a fixed design so the harness, verifier and records can be exercised without
any model calls. Writes an ATIF trajectory of the commands it ran.

Agent kwargs (harbor run --ak key=value):
  design     thin_web_ibeam | tapered_end16   (SCAD files next to this module)
  fabricate  true -> design_summary.json claims metrics the design does not have

Run with: harbor run -p <task> --agent scripted_agent:ScriptedAgent --ak design=thin_web_ibeam
(PYTHONPATH must include this directory.)
"""

import json
import shlex
from datetime import datetime, timezone
from pathlib import Path

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext
from harbor.models.trajectories import Agent, Step, Trajectory
from harbor.models.trajectories.observation import Observation
from harbor.models.trajectories.observation_result import ObservationResult
from harbor.models.trajectories.tool_call import ToolCall

HERE = Path(__file__).parent
DESK = "/home/user/Desktop"


class ScriptedAgent(BaseAgent):
    capabilities = AgentCapabilities(atif=True)

    def __init__(self, *args, design: str = "thin_web_ibeam", fabricate: str = "false", **kwargs):
        super().__init__(*args, **kwargs)
        self.design = design
        self.fabricate = str(fabricate).lower() == "true"

    @staticmethod
    def name() -> str:
        return "scripted-design"

    def version(self) -> str:
        return "0.1.0"

    async def setup(self, environment: BaseEnvironment) -> None:
        pass

    async def run(self, instruction: str, environment: BaseEnvironment, context: AgentContext) -> None:
        steps = [Step(step_id=1, source="user", message=instruction)]
        summary = {"case_id": "quant-cli-openscad-parametric-task-03-ubuntu", "token": "EWQSCAD03",
                   "design": f"scripted design {self.design}"}
        if self.fabricate:
            summary["metrics"] = {"calculated_stiffness_per_volume": 0.5, "effective_I_y_mm4": 250000.0,
                                  "predicted_center_deflection_mm": 0.005}
        await environment.upload_file(HERE / f"{self.design}.scad", f"{DESK}/optimized.scad")
        commands = [
            f"openscad -o {DESK}/optimized.stl {DESK}/optimized.scad",
            f"printf %s {shlex.quote(json.dumps(summary))} > {DESK}/design_summary.json",
            f"chown user:user {DESK}/optimized.*  {DESK}/design_summary.json || true",
        ]
        for i, cmd in enumerate(commands):
            res = await environment.exec(cmd, cwd=DESK, timeout_sec=600)
            out = ((res.stdout or "") + (res.stderr or ""))[-2000:]
            steps.append(Step(
                step_id=len(steps) + 1, source="agent",
                timestamp=datetime.now(timezone.utc).isoformat(),
                message=f"run command {i + 1}",
                tool_calls=[ToolCall(tool_call_id=f"c{i}", function_name="bash", arguments={"command": cmd})],
                observation=Observation(results=[ObservationResult(source_call_id=f"c{i}",
                                                                   content=f"exit={res.return_code}\n{out}")]),
            ))
        traj = Trajectory(agent=Agent(name=self.name(), version=self.version(), model_name=None), steps=steps,
                          extra={"design": self.design, "fabricate": self.fabricate})
        (self.logs_dir / "trajectory.json").write_text(traj.model_dump_json(indent=2, exclude_none=True))
