"""evalkit 1: shared grading helper (result contract v1, docs/result-contract.md).

Canonical copy: shared/evalkit.py. Each problem carries an identical copy in tests/ so it runs on its own
(scripts/sync_shared.py writes and --check verifies the copies). Python standard library only.

Usage inside tests/grade.py:
    from evalkit import Grader, Fail, Unmeasured
    g = Grader(Path(__file__).parent)            # loads tests/requirements.json
    g.measure("tip_uy", "tip_deflection", -0.19, "mm", "CalculiX re-solve")
    g.stage("tip_deflection", check_fn)          # dependencies, instrument errors -> unmeasured
    g.write(out_dir)
"""

import hashlib
import json
import traceback
from pathlib import Path

EVALKIT_VERSION = "1"
RESULT_CONTRACT = "engineering-evals/result@1"
REQUIREMENTS_CONTRACT = "engineering-evals/requirements@1"
VERDICTS = {"pass", "fail", "unmeasured", "measured"}


def tree_sha256(root, *, ignore_cache=False):
    """Fingerprint relative file names and contents, independent of the host path."""
    digest = hashlib.sha256()
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if ignore_cache and ("__pycache__" in relative.parts or path.suffix in (".pyc", ".pyo")):
            continue
        if path.is_file():
            digest.update(relative.as_posix().encode() + b"\0")
            with path.open("rb") as stream:
                digest.update(hashlib.file_digest(stream, "sha256").digest())
    return digest.hexdigest()


class Fail(Exception):
    """The submission does not meet the requirement."""


class Unmeasured(Exception):
    """The requirement could not be judged (instrument error, missing evidence that isn't the submission's fault)."""


class Grader:
    def __init__(self, tests_dir):
        self.tests_dir = Path(tests_dir)
        self.verifier_inputs_sha256 = tree_sha256(self.tests_dir, ignore_cache=True)
        workspace = Path("/home/user/Desktop")
        self.submission_sha256 = tree_sha256(workspace) if workspace.is_dir() else None
        spec = json.loads((self.tests_dir / "requirements.json").read_text())
        if spec.get("contract") != REQUIREMENTS_CONTRACT:
            raise ValueError(f"requirements.json must declare contract {REQUIREMENTS_CONTRACT}")
        self.problem = spec["problem"]
        self.requirements = spec["requirements"]
        self.not_measured = list(spec.get("not_measured", []))
        self._req = {r["id"]: r for r in self.requirements}
        self.measurements, self.references, self.diagnostics = [], [], {}
        self.verdicts = {}

    # --- evidence -------------------------------------------------------------------------------------
    def measure(self, mid, quantity, value, unit, instrument, status="measured", reason=None, **extra):
        if value is None and status == "measured":
            status = "unmeasured"
        m = {"id": mid, "quantity": quantity, "value": value, "unit": unit, "instrument": instrument, "status": status}
        if reason:
            m["reason"] = reason
        m.update(extra)
        self.measurements.append(m)
        return value

    def reference(self, rid, quantity, value, unit, kind, source):
        self.references.append({"id": rid, "quantity": quantity, "value": value, "unit": unit, "kind": kind, "source": source})
        return value

    # --- verdicts -------------------------------------------------------------------------------------
    def verdict(self, rid, verdict, basis="", evidence=None, measurements=(), references=(), conflict=False, conflict_with=None, **extra):
        if rid not in self._req:
            raise KeyError(f"unknown requirement {rid}")
        if verdict not in VERDICTS:
            raise ValueError(f"bad verdict {verdict}")
        v = {"requirement": rid, "verdict": verdict, "basis": basis, "measurements": list(measurements),
             "references": list(references), "conflict": bool(conflict)}
        if evidence:
            v["evidence"] = str(evidence)[:800]
        if conflict_with:
            v["conflict_with"] = conflict_with
        v.update(extra)
        self.verdicts[rid] = v
        return verdict

    def blocked(self, rid):
        """Unmet prerequisites of a requirement (those whose verdict isn't pass)."""
        return [d for d in self._req[rid].get("depends_on", []) if self.verdicts.get(d, {}).get("verdict") != "pass"]

    def stage(self, rid, fn, basis="", measurements=(), references=(), instrument_errors=()):
        """Run check fn for requirement rid. fn returns None (pass), or raises Fail / Unmeasured.
        Other exceptions whose message contains one of instrument_errors are unmeasured; the rest are fail."""
        blocked = self.blocked(rid)
        if blocked:
            return self.verdict(rid, "unmeasured", f"prerequisite not passed: {', '.join(blocked)}")
        try:
            fn()
            return self.verdict(rid, "pass", basis, measurements=measurements, references=references)
        except Unmeasured as exc:
            return self.verdict(rid, "unmeasured", "instrument could not judge", evidence=exc)
        except Fail as exc:
            return self.verdict(rid, "fail", basis, evidence=exc, measurements=measurements, references=references)
        except Exception as exc:  # noqa: BLE001 - classify, never crash the grader
            msg = f"{type(exc).__name__}: {exc}"
            if any(k in msg for k in instrument_errors):
                return self.verdict(rid, "unmeasured", "instrument error", evidence=msg)
            return self.verdict(rid, "fail", basis or "check raised an error", evidence=msg,
                                traceback_tail=traceback.format_exc()[-400:])

    @staticmethod
    def compare(value, limit, reference_value=None):
        """Apply a structured limit to a number. Returns True/False."""
        op = limit["op"]
        if op == "<=":
            return value <= limit["value"]
        if op == ">=":
            return value >= limit["value"]
        if op == "<":
            return value < limit["value"]
        if op == ">":
            return value > limit["value"]
        if op == "between":
            return limit["low"] <= value <= limit["high"]
        if op == "within":
            tol = limit["tolerance"] * (abs(reference_value) if limit.get("tolerance_kind", "relative") == "relative" else 1.0)
            return abs(value - reference_value) <= tol
        raise ValueError(f"unknown limit op {op}")

    def limit(self, rid):
        return self._req[rid].get("limit")

    # --- output ---------------------------------------------------------------------------------------
    def files_sha256(self):
        h = hashlib.sha256()
        for p in sorted(self.tests_dir.glob("*.py")) + [self.tests_dir / "requirements.json"]:
            h.update(p.name.encode())
            h.update(p.read_bytes())
        return h.hexdigest()

    def result(self):
        ordered = []
        for r in self.requirements:
            v = self.verdicts.get(r["id"])
            if v is None:
                v = {"requirement": r["id"], "verdict": "unmeasured", "basis": "grader did not evaluate this requirement",
                     "measurements": [], "references": [], "conflict": False}
            ordered.append(v)
        return {
            "contract": RESULT_CONTRACT,
            "problem": self.problem,
            "grader": {"files_sha256": self.files_sha256(), "evalkit": EVALKIT_VERSION,
                       "inputs_sha256": self.verifier_inputs_sha256},
            "submission_sha256": self.submission_sha256,
            "requirements": self.requirements,
            "measurements": self.measurements,
            "references": self.references,
            "verdicts": ordered,
            "not_measured": self.not_measured,
            "diagnostics": self.diagnostics,
        }

    def summary(self, result=None):
        result = result or self.result()
        kinds = {r["id"]: r["kind"] for r in self.requirements}
        out = {}
        for v in result["verdicts"]:
            k = kinds[v["requirement"]]
            out.setdefault(k, {}).setdefault(v["verdict"], 0)
            out[k][v["verdict"]] += 1
        return out

    def write(self, out_dir):
        """Write result.json and a numeric reward.json mirror (for Harbor's viewer only; never for reporting)."""
        out = Path(out_dir)
        out.mkdir(parents=True, exist_ok=True)
        res = self.result()
        (out / "result.json").write_text(json.dumps(res, indent=2, default=str))
        gates = [v for v in res["verdicts"] if self._req[v["requirement"]]["kind"] in ("gate", "process")]
        (out / "reward.json").write_text(json.dumps({"gates_pass": 1.0 if gates and all(v["verdict"] == "pass" for v in gates) else 0.0}))
        print(json.dumps({"problem": self.problem["name"], "summary": self.summary(res)}))
        return res
