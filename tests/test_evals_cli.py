"""The ./evals entry point: project-only writes, catalogue, collection creation and example staging (no Docker needed)."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EVALS = [sys.executable, str(ROOT / "scripts" / "evals.py")]


def run(*args):
    return subprocess.run([*EVALS, *args], capture_output=True, text=True)


class EvalsCli(unittest.TestCase):
    def test_problems_lists_the_starter_library_once(self):
        rows = json.loads(run("problems", "--json", "--project", tempfile.mkdtemp()).stdout)
        names = [r["name"] for r in rows]
        self.assertEqual(len(names), len(set(names)))
        self.assertIn("antialias-filter-design", names)
        self.assertTrue(all(r["origin"] == "library" for r in rows))

    def test_new_collection_writes_only_into_the_project(self):
        project = Path(tempfile.mkdtemp())
        out = run("new-collection", "My Suite", "--problem", "antialias-filter-design",
                  "--problem", "cantilever-beam-sizing-verified", "--project", str(project), "--json")
        self.assertEqual(out.returncode, 0, out.stderr)
        manifest = json.loads((project / "collections" / "my-suite" / "collection.json").read_text())
        self.assertEqual(manifest["contract"], "engineering-evals/collection@1")
        self.assertEqual([e["id"] for e in manifest["entries"]], ["antialias-filter-design", "cantilever-beam-sizing-verified"])
        again = run("new-collection", "My Suite", "--problem", "antialias-filter-design", "--project", str(project))
        self.assertNotEqual(again.returncode, 0)  # never overwrites
        self.assertNotEqual(run("new-collection", "x", "--problem", "../../etc", "--project", str(project)).returncode, 0)
        self.assertNotEqual(run("new-collection", "x", "--problem", "a", "--project", str(ROOT / "inside")).returncode, 0)

    def test_example_work_stages_a_control_case_like_qualification(self):
        dest = Path(tempfile.mkdtemp()) / "example"
        problem = ROOT / "problems" / "cantilever-beam-sizing-parametric"
        out = run("example-work", str(problem), "f60-oracle-minimum", str(dest))
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(sorted(p.name for p in (dest / "work").iterdir()), ["beam.inp", "summary.txt"])
        self.assertTrue((dest / "inputs.json").is_file())
        self.assertNotEqual(run("example-work", str(problem), "../controls", str(dest.parent / "x")).returncode, 0)
        self.assertNotEqual(run("example-work", str(problem), "f60-oracle-minimum", str(dest)).returncode, 0)  # exists


if __name__ == "__main__":
    unittest.main()
