import json
import os
import subprocess
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import collection


def result(verdict="pass"):
    return {
        "requirements": [{"id": "stress", "kind": "gate", "statement": "Stress within limit"},
                         {"id": "report", "kind": "reporting", "statement": "Report supplied"}],
        "verdicts": [{"requirement": "stress", "verdict": verdict},
                     {"requirement": "report", "verdict": "fail"}],
        "evaluation": {
            "evaluator_sha256": "tests",
            "entry_sha256": "entry",
            "problem": {"identity": {"tests": "tests", "instruction": "original"}, "verifier_image_id": "verifier"},
            "instance": {"parameters_sha256": "parameters"},
            "qualification": {"status": "qualified-instance"},
        },
    }


def metadata(rows, conditions=None):
    return {"contract": collection.RUN, "collection": {"name": "demo"}, "run_id": "test",
            "system": {"name": "system", "version": "1"}, "conditions": conditions or {},
            "entries": [{"id": key, "problem": "beam", "tags": ["structural"], "delivered": state == "evaluated",
                         "outcome": state, **({"qualification": "qualified-instance", "verifier_runtime_sha256": "runtime"} if state == "evaluated" else {})}
                        for key, state in rows.items()]}


class CollectionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.problem = ROOT / "problems/cantilever-beam-sizing-parametric"

    def manifest(self, entries):
        path = self.root / "collection.json"
        path.write_text(json.dumps({"contract": collection.COLLECTION, "name": "demo", "entries": entries}))
        return path

    def test_manifest_supports_external_paths_and_distinct_instances(self):
        manifest = self.manifest([{"id": "small", "problem": str(self.problem), "inputs": {"tip_load_n": 40}},
                                  {"id": "large", "problem": str(self.problem), "inputs": {"tip_load_n": 60}}])
        _, entries, records = collection.load_collection(manifest)
        self.assertEqual([e["inputs"]["tip_load_n"] for e in entries], [40, 60])
        self.assertEqual(records, self.root / "records")

    def test_manifest_refuses_duplicate_ids_escape_and_bad_tags(self):
        for options in ([{"id": "x"}, {"id": "x"}], [{"id": "../x"}], [{"tags": "structural"}], [{"inputs": []}]):
            with self.subTest(options=options), self.assertRaises(ValueError):
                collection.load_collection(self.manifest([dict(problem=str(self.problem), **x) for x in options]))

    def test_report_distinguishes_no_output_and_unmeasured(self):
        with_output = self.root / "beam"
        with_output.mkdir()
        collection.write_json(with_output / "result.json", result("unmeasured"))
        collection.write_json(self.root / "run.json", metadata({"beam": "evaluated", "missing": "no-output",
                                                                "interrupted": "pending", "broken": "not-evaluated"}))
        report = collection.write_report(self.root)
        self.assertEqual(report["by_tag"]["structural"],
                         {"gate-unmeasured": 1, "no-output": 1, "pending": 1, "not-evaluated": 1})
        self.assertEqual(report["entries"][0]["counts"], {"gate": {"unmeasured": 1}, "reporting": {"fail": 1}})
        markdown = (self.root / "report.md").read_text()
        self.assertIn("| missing | no-output | - | - | - | not-checked |", markdown)
        self.assertIn("| beam | gate-unmeasured | 0/0/1 | 0/1/0 |", markdown)

    def compare(self, base, candidate, cb=None, cc=None, policy=None):
        return collection.compare_runs(metadata({"beam": "evaluated"}, cb), {"beam": base},
                                       metadata({"beam": "evaluated"}, cc), {"beam": candidate},
                                       policy or collection.DEFAULT_POLICY)

    def test_gate_transitions(self):
        for b, c, change, verdict in [
            ("pass", "pass", "unchanged", "pass"), ("pass", "fail", "regression", "fail"),
            ("pass", "unmeasured", "regression", "fail"), ("fail", "unmeasured", "changed", "pass"),
            ("unmeasured", "fail", "changed", "pass"), ("unmeasured", "pass", "improvement", "pass"),
        ]:
            with self.subTest(b=b, c=c):
                report = self.compare(result(b), result(c))
                self.assertEqual(report["verdict"], verdict)
                self.assertEqual(report["entries"][0]["requirements"][1]["change"], change)

    def test_identity_and_definition_changes_are_incomparable(self):
        for key in ("evaluator_sha256", "entry_sha256", "problem", "instance", "qualification", "definition"):
            with self.subTest(key=key):
                changed = result("fail")
                if key == "definition":
                    changed["requirements"][0]["statement"] = "Different stress limit"
                else:
                    replacement = dict(problem={"identity": {"instruction": "changed"}},
                                       instance={"parameters_sha256": "different"},
                                       qualification={"status": "unqualified"})
                    changed["evaluation"][key] = replacement.get(key, "changed")
                report = self.compare(result(), changed)
                self.assertEqual(report["verdict"], "fail")
                self.assertEqual(report["entries"][0]["requirements"][1]["change"], "not-comparable")

    def test_conditions_block_classification_even_with_permissive_policy(self):
        policy = {**collection.DEFAULT_POLICY, "conditions_must_match": ["toolchain"]}
        for b, c in [({"toolchain": "a"}, {"toolchain": "b"}), ({}, {}), ({"toolchain": None}, {})]:
            report = self.compare(result(), result("fail"), b, c, policy)
            self.assertEqual(report["verdict"], "fail")
            self.assertEqual(report["entries"][0]["requirements"][1]["change"], "not-comparable")
        permissive = {**policy, "fail_on": []}
        report = self.compare(result(), result("fail"), {"toolchain": 1}, {"toolchain": 2}, permissive)
        self.assertEqual(report["entries"][0]["requirements"][1]["change"], "not-comparable")

    def test_added_removed_no_output_and_infrastructure_failure(self):
        b = metadata({"removed": "evaluated", "hole": "no-output", "pending": "evaluated"})
        c = metadata({"added": "evaluated", "hole": "no-output", "pending": "pending"})
        report = collection.compare_runs(b, {"removed": result(), "hole": None, "pending": result()},
                                         c, {"added": result(), "hole": None, "pending": None}, collection.DEFAULT_POLICY)
        self.assertEqual({e["id"]: e["status"] for e in report["entries"]},
                         {"added": "new-in-candidate", "hole": "no-output", "pending": "not-evaluated",
                          "removed": "missing-in-candidate"})
        self.assertEqual(report["verdict"], "fail")

    def test_evaluator_runtime_change_blocks_regression(self):
        b = metadata({"beam": "evaluated"})
        c = metadata({"beam": "evaluated"})
        c["entries"][0]["verifier_runtime_sha256"] = "different"
        report = collection.compare_runs(b, {"beam": result()}, c, {"beam": result("fail")},
                                         collection.DEFAULT_POLICY)
        self.assertEqual(report["verdict"], "fail")
        self.assertEqual(report["entries"][0]["status"], "not-comparable")

    def test_mid_run_failure_records_error_and_refuses_overwrite(self):
        rows = [{"problem": str(self.problem), "id": name} for name in ("first", "broken", "missing")]
        args = Namespace(collection=self.manifest(rows), conditions=None, run_id="test",
                         outputs=self.root / "outputs", system="a", version="v")
        for name in ("first", "broken"):
            (args.outputs / name / "work").mkdir(parents=True)
        first = result()
        with patch.object(collection, "build", return_value=("test-image", "verifier")) as build, \
                patch.object(collection, "invoke", side_effect=[(0, first, b""), subprocess.TimeoutExpired("docker", 1)]), \
                patch.object(collection, "check", return_value=[]), patch.object(collection, "identity_errors", return_value=[]), \
                patch.object(collection.entry, "summary", return_value="Evidence"), \
                patch.object(collection, "runtime_fingerprints", return_value={"verifier": "runtime"}):
            self.assertEqual(collection.cmd_evaluate(args), 1)
            self.assertEqual(build.call_count, 1)
        run = self.root / "records/a/v/test"
        _, meta, results = collection.load_run(run)
        self.assertEqual([row["outcome"] for row in meta["entries"]], ["evaluated", "not-evaluated", "no-output"])
        self.assertIsNotNone(results["first"])
        self.assertIsNone(results["broken"])
        self.assertTrue((run / "broken/error.json").is_file())
        with self.assertRaises(FileExistsError):
            collection.cmd_evaluate(args)

    def test_image_build_failure_is_not_no_output(self):
        rows = [{"problem": str(self.problem), "id": "broken"}]
        args = Namespace(collection=self.manifest(rows), conditions=None, run_id="test",
                         outputs=self.root / "outputs", system="a", version="v")
        (args.outputs / "broken/work").mkdir(parents=True)
        with patch.object(collection, "build", side_effect=subprocess.CalledProcessError(1, "docker", stderr="build failed")):
            self.assertEqual(collection.cmd_evaluate(args), 1)
        run = self.root / "records/a/v/test"
        self.assertIn("build failed", (run / "broken/error.json").read_text())


@unittest.skipUnless(os.environ.get("EVALS_DOCKER_TEST") == "1", "set EVALS_DOCKER_TEST=1 to use Docker")
class DockerJourneyTest(unittest.TestCase):
    def test_private_collection_and_ci_gate(self):
        def status():
            return subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all"], cwd=ROOT)

        before = status()
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(["bash", str(ROOT / "examples/ci/rehearse.sh")], cwd=tmp,
                           env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}, check=True)
        self.assertEqual(status(), before)


def objective_result(verdict="pass", stiffness=0.05):
    r = result(verdict)
    r["requirements"].append({"id": "stiffness", "kind": "objective", "statement": "Maximise stiffness per volume",
                              "limit": {"direction": "maximize", "quantity": "stiffness_per_volume"}})
    r["measurements"] = [{"id": "fe_stiffness", "quantity": "stiffness_per_volume", "value": stiffness, "instrument": "3D FE"}]
    r["verdicts"].append({"requirement": "stiffness", "verdict": "measured", "measurements": ["fe_stiffness"]})
    return r


class VersionComparisonTests(unittest.TestCase):
    """Attempt groups: k of n per requirement, consistent and partial changes, variable outcomes, objectives as values."""

    def side(self, verdicts, conditions=None, stiffness=None):
        runs = []
        for i, v in enumerate(verdicts):
            res = objective_result(v, stiffness[i]) if stiffness else result(v)
            runs.append((metadata({"beam": "evaluated"}, conditions), {"beam": res}))
        return runs

    def change(self, a, b, requirement="stress", a_opts=None, b_opts=None):
        report = collection.compare_versions(self.side(a, **(a_opts or {})), self.side(b, **(b_opts or {})))
        entry = report["entries"][0]
        return report, next(r for r in entry["requirements"] if r["requirement"] == requirement)

    def test_classes_follow_the_stated_rule(self):
        cases = [
            (["fail", "fail", "fail"], ["pass", "pass", "pass"], "consistent-improvement"),
            (["pass", "pass"], ["fail", "fail"], "consistent-regression"),
            (["fail", "fail", "fail"], ["pass", "fail", "pass"], "partial-improvement"),
            (["pass", "pass", "pass"], ["pass", "fail", "pass"], "partial-regression"),
            (["pass", "pass"], ["pass", "pass"], "unchanged"),
            (["pass", "fail"], ["fail", "pass"], "variable"),
            (["fail"], ["pass"], "consistent-improvement"),  # single attempts: same as the run comparison's labels
        ]
        for a, b, expected in cases:
            with self.subTest(a=a, b=b):
                _, row = self.change(a, b)
                self.assertEqual(row["change"], expected)
                self.assertEqual(row["a"]["passed"], a.count("pass"))
                self.assertEqual(row["a"]["attempts"], len(a))
                self.assertEqual(row["b"]["passed"], b.count("pass"))

    def test_objectives_are_values_never_verdicts(self):
        _, row = self.change(["pass", "pass"], ["pass", "pass"], requirement="stiffness",
                             a_opts={"stiffness": [0.04, 0.041]}, b_opts={"stiffness": [0.05, 0.052]})
        self.assertEqual(row["change"], "values")
        self.assertEqual(row["a"]["values"], [0.04, 0.041])
        self.assertEqual(row["b"]["values"], [0.05, 0.052])
        self.assertEqual(row["direction"], "maximize")

    def test_evaluation_identity_differences_are_not_comparable(self):
        a = self.side(["pass", "pass"])
        b = self.side(["fail", "fail"])
        b[1][1]["beam"]["evaluation"]["evaluator_sha256"] = "other"
        report = collection.compare_versions(a, b)
        entry = report["entries"][0]
        self.assertEqual(entry["status"], "not-comparable")
        self.assertTrue(all(r["change"] == "not-comparable" for r in entry["requirements"]))

    def test_declared_conditions_may_differ_and_are_shown(self):
        report = collection.compare_versions(self.side(["pass"], conditions={"agent": "codex"}),
                                             self.side(["fail"], conditions={"agent": "other-agent"}))
        self.assertEqual(report["differing_conditions"], ["agent"])
        self.assertEqual(report["entries"][0]["status"], "compared")

    def test_missing_outputs_are_counted_not_hidden(self):
        a = self.side(["pass", "pass"])
        b = self.side(["pass"]) + [(metadata({"beam": "no-output"}), {"beam": None})]
        report = collection.compare_versions(a, b)
        entry = report["entries"][0]
        self.assertEqual(entry["b"], {"attempts": 2, "evaluated": 1, "no_output": 1, "not_evaluated": 0})
