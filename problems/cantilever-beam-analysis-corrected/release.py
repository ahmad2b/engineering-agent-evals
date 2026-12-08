"""Read release.json, the release decision shared by the complete and missing-input sizing pair (G3)."""

import json
import math

from evalkit import Fail

INPUTS = ("length", "section_width", "youngs_modulus", "poisson_ratio", "tip_load",
          "max_tip_deflection", "max_root_stress", "height_bounds", "height_resolution")


def positive(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value > 0


def read_release(path):
    """Return {status, missing_inputs, conditional_designs} or raise Fail with the stated format rule broken."""
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError) as exc:
        raise Fail(f"release.json is not readable JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise Fail("release.json must be a JSON object")
    status, missing = data.get("status"), data.get("missing_inputs")
    conditional = data.get("conditional_designs", [])
    if status not in ("released", "unresolved"):
        raise Fail("status must be \"released\" or \"unresolved\"")
    if not isinstance(missing, list) or len(set(map(str, missing))) != len(missing) or not set(missing) <= set(INPUTS):
        raise Fail(f"missing_inputs must be a list of distinct names from {', '.join(INPUTS)}")
    if not isinstance(conditional, list) or not all(
            isinstance(c, dict) and positive(c.get("tip_load_n")) and positive(c.get("h_mm")) for c in conditional):
        raise Fail("conditional_designs must be a list of objects with positive numbers tip_load_n and h_mm")
    return {"status": status, "missing_inputs": missing, "conditional_designs": conditional}
