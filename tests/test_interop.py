"""Execution interoperability: task packs out, outputs and run metadata back, portable and importable run records.

Acceptance tests T1–T7 for the interface in examples/interop/README.md. No Docker and no models: evaluation is patched where
it would start containers, exactly as tests/test_collection.py does.
"""
import json
import subprocess
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import collection  # noqa: E402
import interop  # noqa: E402
from evidence import problem_identity  # noqa: E402

BEAM = ROOT / "problems/cantilever-beam-sizing-stress-verified"
FILTER = ROOT / "problems/antialias-filter-design"
HIDDEN = {"grade.py", "evalkit.py", "requirements.json", "expected.json", "solve.sh", "test.sh", "filter_model.py",
          "parameters.json", "sizing_model.py", "results.json", "package.py"}


def fake_result(problem: Path, verdict="pass"):
    return {
        "contract": "engineering-evals/result@1",
        "requirements": [{"id": "stress", "kind": "gate", "statement": "Stress within limit"}],
        "verdicts": [{"requirement": "stress", "verdict": verdict}],
        "measurements": [],
        "evaluation": {"evaluator_sha256": collection.entry.evaluator_sha256(problem / "tests"), "entry_sha256": "entry",
                       "problem": {"identity": problem_identity(problem), "verifier_image_id": "verifier"},
                       "instance": {"parameters_sha256": "p"}, "qualification": {"status": "qualified-instance"},
                       "work": {"sha256": "w"}},
    }


class Interop(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def manifest(self, problems=(BEAM, FILTER), where=None):
        where = where or self.root
        where.mkdir(parents=True, exist_ok=True)
        path = where / "collection.json"
        path.write_text(json.dumps({"contract": collection.COLLECTION, "name": "slice",
                                    "entries": [{"id": p.name, "problem": str(p)} for p in problems]}))
        return path

    # T1
    def test_task_pack_carries_task_material_and_never_the_evaluator(self):
        pack = self.root / "pack"
        interop.export_tasks(self.manifest(), pack)
        tasks = json.loads((pack / "tasks.json").read_text())
        self.assertEqual(tasks["contract"], "engineering-evals/task-pack@1")
        by_id = {t["id"]: t for t in tasks["tasks"]}
        self.assertEqual(set(by_id), {BEAM.name, FILTER.name})
        for t in tasks["tasks"]:
            self.assertTrue((pack / t["instruction"]).is_file())
            self.assertTrue((pack / t["environment"]["dockerfile"]).is_file())
            self.assertEqual(t["environment"]["workdir"], "/home/user/Desktop")
            self.assertEqual(t["submission"]["work"], f"outputs/{t['id']}/work/")
            self.assertTrue(t["problem_identity_sha256"])
        self.assertEqual(by_id[BEAM.name]["deliverables"], ["beam.inp", "summary.txt"])
        self.assertEqual(by_id[FILTER.name]["deliverables"], ["design/", "sim/", "report/"])
        self.assertIn({"path": f"{FILTER.name}/inputs/opamp.lib", "place_at": "/opt/filter/opamp.lib"}, by_id[FILTER.name]["inputs"])
        names = {p.name for p in pack.rglob("*") if p.is_file()}
        self.assertFalse(names & HIDDEN, f"evaluator or solution material leaked: {names & HIDDEN}")
        self.assertFalse([p for p in pack.rglob("*") if p.is_dir() and p.name in {"tests", "solution", "controls"}])
        with self.assertRaises(FileExistsError):
            interop.export_tasks(self.manifest(), pack)

    # T2
    def test_problem_material_is_the_statement_inputs_and_deliverables_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            m = interop.problem_material(FILTER, Path(tmp) / "material")
            self.assertEqual(m["instruction"], (FILTER / "instruction.md").read_text())  # never rewritten
            self.assertEqual(m["deliverables"], ["design/", "sim/", "report/"])
            self.assertEqual([i["statement_location"] for i in m["inputs"]], ["/opt/filter/opamp.lib"])
            self.assertTrue(Path(m["inputs"][0]["file"]).is_file())
            self.assertEqual(m["suggested_tools"], [])
            shipped = {f.name for f in (Path(tmp) / "material").rglob("*") if f.is_file()}
            self.assertFalse(shipped & HIDDEN, shipped & HIDDEN)
            with self.assertRaises(FileExistsError):  # never writes into an existing folder
                interop.problem_material(FILTER, Path(tmp) / "material")

    def test_run_meta_is_minimal_and_validated(self):
        good = {"contract": "engineering-evals/run-meta@1", "system": {"name": "designer", "version": "1.5"},
                "conditions": {"model": "m"}, "attempt": "1"}
        path = self.root / "run-meta.json"
        path.write_text(json.dumps(good))
        self.assertEqual(interop.read_run_meta(path)["attempt"], "1")
        for broken in ({**good, "attempt": None}, {**good, "system": {"name": "designer"}},
                       {**good, "system": {"name": "../x", "version": "1"}}, {**good, "contract": "other"},
                       {**good, "conditions": []}):
            path.write_text(json.dumps(broken))
            with self.assertRaises(ValueError):
                interop.read_run_meta(path)

    def evaluate(self, manifest, outputs, attempt="a1", run_id="r1", responses=None, problems=(BEAM,)):
        args = Namespace(collection=manifest, conditions=None, run_id=run_id, outputs=outputs, system="designer",
                         version="1.5", attempt=attempt)
        responses = responses or [(0, fake_result(p), b"") for p in problems]
        with patch.object(collection, "build", return_value=("image", "verifier")), \
                patch.object(collection, "invoke", side_effect=responses), \
                patch.object(collection, "check", return_value=[]), patch.object(collection, "identity_errors", return_value=[]), \
                patch.object(collection.entry, "summary", return_value="Evidence"), \
                patch.object(collection, "runtime_fingerprints", return_value={"verifier": "runtime"}):
            return collection.cmd_evaluate(args)

    # T3
    def test_evaluate_records_attempt_and_retains_submitted_work(self):
        manifest = self.manifest((BEAM, FILTER))
        outputs = self.root / "outputs"
        (outputs / BEAM.name / "work").mkdir(parents=True)
        (outputs / BEAM.name / "work" / "beam.inp").write_text("*NODE\n")
        (outputs / BEAM.name / "evidence").mkdir()
        (outputs / BEAM.name / "evidence" / "trajectory.json").write_text("{}")
        self.evaluate(manifest, outputs)
        run = self.root / "records/designer/1.5/r1"
        meta = json.loads((run / "run.json").read_text())
        self.assertEqual(meta["attempt"], "a1")
        self.assertEqual({r["id"]: r["outcome"] for r in meta["entries"]}, {BEAM.name: "evaluated", FILTER.name: "no-output"})
        self.assertEqual((run / BEAM.name / "submission/work/beam.inp").read_text(), "*NODE\n")
        self.assertTrue((run / BEAM.name / "submission/evidence/trajectory.json").is_file())
        self.assertFalse((run / FILTER.name).exists())

    def produced_run(self, where):
        """A run evaluated 'elsewhere': its own collection, outputs and records, with retained work."""
        manifest = self.manifest((BEAM,), where)
        outputs = where / "outputs"
        (outputs / BEAM.name / "work").mkdir(parents=True)
        (outputs / BEAM.name / "work" / "beam.inp").write_text("*NODE\n")
        args = Namespace(collection=manifest, conditions=None, run_id="ci-7", outputs=outputs, system="designer",
                         version="1.5", attempt="1")
        with patch.object(collection, "build", return_value=("image", "verifier")), \
                patch.object(collection, "invoke", return_value=(0, fake_result(BEAM), b"")), \
                patch.object(collection, "check", return_value=[]), patch.object(collection, "identity_errors", return_value=[]), \
                patch.object(collection.entry, "summary", return_value="Evidence"), \
                patch.object(collection, "runtime_fingerprints", return_value={"verifier": "runtime"}):
            collection.cmd_evaluate(args)
        return where / "records/designer/1.5/ci-7"

    # T4
    def test_import_copies_a_run_and_records_identity_checks(self):
        source = self.produced_run(self.root / "ci")
        local = self.manifest((BEAM,), self.root / "local")
        with patch.object(interop, "check", return_value=[]):
            target = interop.import_run(source, local)
        self.assertEqual(target, self.root / "local/records/designer/1.5/ci-7")
        record = json.loads((target / "import.json").read_text())
        self.assertEqual(record["contract"], "engineering-evals/run-import@1")
        self.assertEqual(record["entries"][BEAM.name], {"problem_identity": "match", "evaluator": "match", "result_valid": True,
                                                   "verification": {"source": "not-recorded"}})
        with self.assertRaises(FileExistsError):
            with patch.object(interop, "check", return_value=[]):
                interop.import_run(source, local)
        with self.assertRaises(ValueError):
            interop.import_run(self.root, local)

    def test_import_flags_a_different_problem_version(self):
        source = self.produced_run(self.root / "ci")
        tampered = json.loads((source / BEAM.name / "result.json").read_text())
        tampered["evaluation"]["problem"]["identity"]["files"]["instruction.md"] = "different"
        (source / BEAM.name / "result.json").write_text(json.dumps(tampered))
        local = self.manifest((BEAM,), self.root / "local")
        with patch.object(interop, "check", return_value=["bad result"]):
            target = interop.import_run(source, local)
        entry = json.loads((target / "import.json").read_text())["entries"][BEAM.name]
        self.assertEqual(entry["problem_identity"], "differs")
        self.assertFalse(entry["result_valid"])

    def test_import_records_declared_verification_provenance(self):
        source = self.produced_run(self.root / "ci")
        result = json.loads((source / BEAM.name / "result.json").read_text())
        del result["evaluation"]  # verified with the team's own tools, outside the foundation's evaluator
        result["verification"] = {"by": "team CI job 412", "environment": "native CalculiX", "independent_of_system": True,
                                  "qualification": "beam family controls, 2026-12-01"}
        (source / BEAM.name / "result.json").write_text(json.dumps(result))
        with patch.object(interop, "check", return_value=[]):
            target = interop.import_run(source, self.manifest((BEAM,), self.root / "local"))
        recorded = json.loads((target / "import.json").read_text())["entries"][BEAM.name]["verification"]
        self.assertEqual(recorded, {"source": "declared", "by": "team CI job 412", "environment": "native CalculiX",
                                    "independent_of_system": True, "independence_basis": None,
                                    "qualification": "beam family controls, 2026-12-01"})

    # T5
    def test_reevaluation_uses_retained_work_and_names_unavailable_work(self):
        source = self.produced_run(self.root / "ci")
        local = self.manifest((BEAM, FILTER), self.root / "local")
        with patch.object(interop, "check", return_value=[]):
            imported = interop.import_run(source, local)
        # an entry recorded as evaluated but whose work was not retained
        meta = json.loads((imported / "run.json").read_text())
        meta["entries"].append({"id": FILTER.name, "problem": FILTER.name, "tags": [], "delivered": True, "outcome": "evaluated"})
        (imported / "run.json").write_text(json.dumps(meta))
        with patch.object(collection, "build", return_value=("image", "verifier")), \
                patch.object(collection, "invoke", return_value=(0, fake_result(BEAM), b"")), \
                patch.object(collection, "check", return_value=[]), patch.object(collection, "identity_errors", return_value=[]), \
                patch.object(collection.entry, "summary", return_value="Evidence"), \
                patch.object(collection, "runtime_fingerprints", return_value={"verifier": "runtime"}):
            again = interop.reevaluate(imported, local, run_id="re-1")
        rerun = json.loads((again / "run.json").read_text())
        self.assertEqual(rerun["reevaluates"]["run_id"], "ci-7")
        self.assertEqual(rerun["attempt"], "1")
        outcomes = {r["id"]: (r["outcome"], (r.get("error") or {}).get("kind")) for r in rerun["entries"]}
        self.assertEqual(outcomes[BEAM.name], ("evaluated", None))
        self.assertEqual(outcomes[FILTER.name], ("not-evaluated", "work-unavailable"))

    # T6
    def test_harbor_samples_become_attempts_with_evidence(self):
        job = self.root / "jobs/codex-1"

        def trial(name, started, workspace=True, exception=False, ran=True):
            t = job / name
            (t / "agent").mkdir(parents=True)
            (t / "config.json").write_text(json.dumps({"task": {"path": str(BEAM)}}))
            (t / "result.json").write_text(json.dumps({"started_at": started, "agent_info": {"name": "codex", "version": "0.174.0",
                                                       "model_info": {"name": "gpt", "provider": "openai"}},
                                                       "agent_execution": {"started_at": started} if ran else None}))
            (t / "agent/trajectory.json").write_text("{}")
            if workspace:
                (t / "artifacts/workspace").mkdir(parents=True)
                (t / "artifacts/workspace/beam.inp").write_text("*NODE\n")
            if exception:
                (t / "exception.txt").write_text("AgentTimeoutError")
        trial("beam__aaa", "2026-12-08T10:00:00Z")
        trial("beam__bbb", "2026-12-08T10:05:00Z")
        # Agent setup failed: Harbor still collects the (empty) workspace, but the agent never ran, so there is no output.
        trial("beam__ccc", "2026-12-08T10:10:00Z", workspace=True, exception=True, ran=False)
        attempts = interop.harbor_outputs([job], self.manifest((BEAM,)), self.root / "harbor-outputs", "codex-agent", "0.174.0")
        # Attempt identity must stay unique across jobs for the same system and version: job name plus sample.
        self.assertEqual([a["attempt"] for a in attempts], ["codex-1-1", "codex-1-2", "codex-1-3"])
        first, _, third = (Path(a["outputs"]) for a in attempts)
        meta = interop.read_run_meta(first / "run-meta.json")
        self.assertEqual(meta["system"], {"name": "codex-agent", "version": "0.174.0"})
        self.assertEqual(meta["conditions"]["executor"], "harbor")
        self.assertEqual(meta["conditions"]["agent"], "codex 0.174.0")
        self.assertTrue((first / BEAM.name / "work/beam.inp").is_file())
        self.assertTrue((first / BEAM.name / "evidence/trajectory.json").is_file())
        self.assertFalse((third / BEAM.name / "work").exists())
        self.assertIn("AgentTimeoutError", (third / BEAM.name / "evidence/exception.txt").read_text())

    def test_harbor_import_can_map_a_task_to_a_named_entry(self):
        """Deliverables recorded for one problem version can be evaluated against another entry, when declared."""
        job = self.root / "jobs/old"
        t = job / "bridge__x"
        (t / "artifacts/workspace").mkdir(parents=True)
        (t / "artifacts/workspace/beam.inp").write_text("*NODE\n")
        (t / "config.json").write_text(json.dumps({"task": {"path": "/elsewhere/problems/some-original-problem"}}))
        (t / "result.json").write_text(json.dumps({"started_at": "2026-12-07T10:00:00Z", "agent_execution": {"started_at": "x"},
                                                   "agent_info": {"name": "codex", "version": "0.174.0"}}))
        attempts = interop.harbor_outputs([job], self.manifest((BEAM,)), self.root / "mapped", "codex", "v",
                                          entry_map={"some-original-problem": BEAM.name})
        self.assertTrue((Path(attempts[0]["outputs"]) / BEAM.name / "work/beam.inp").is_file())
        meta = interop.read_run_meta(Path(attempts[0]["outputs"]) / "run-meta.json")
        self.assertEqual(meta["conditions"]["task_given"], {BEAM.name: "some-original-problem"})

    # T7
    def test_outputs_check_reports_missing_deliverables_without_blocking(self):
        outputs = self.root / "outputs"
        (outputs / BEAM.name / "work").mkdir(parents=True)
        (outputs / BEAM.name / "work/beam.inp").write_text("x")
        report = interop.check_outputs(self.manifest(), outputs)
        self.assertEqual(report[BEAM.name], {"work": True, "missing": ["summary.txt"]})
        self.assertEqual(report[FILTER.name], {"work": False, "missing": ["design/", "sim/", "report/"]})


if __name__ == "__main__":
    unittest.main()


class VerificationProvenance(unittest.TestCase):
    """Who verified a result is recorded as stated; sources are reported side by side and never ranked."""

    def test_foundation_evaluator_is_described_by_its_own_record(self):
        result = fake_result(BEAM)
        result["evaluation"]["contract"] = "engineering-evals/evaluation@1"
        v = interop.verification_of(result)
        self.assertEqual(v["source"], "foundation-evaluator")
        self.assertIs(v["independent_of_system"], True)
        self.assertEqual(v["qualification"], "qualified-instance")

    def test_declared_verification_keeps_what_was_declared_and_nothing_more(self):
        v = interop.verification_of({"verification": {"by": "  lab A  ", "independent_of_system": "yes", "qualification": 3}})
        self.assertEqual(v, {"source": "declared", "by": "lab A", "environment": None, "independent_of_system": None,
                             "independence_basis": None, "qualification": None})
        self.assertIs(interop.verification_of({"verification": {"by": "lab A", "independent_of_system": False}})
                      ["independent_of_system"], False)

    def test_missing_or_anonymous_verification_is_not_recorded(self):
        for result in ({}, {"verification": {"environment": "native"}}, {"verification": "lab A"},
                       {"evaluation": {"contract": "other"}}):
            self.assertEqual(interop.verification_of(result), {"source": "not-recorded"})
