"""The verifier image's environment requirements, checked before every evaluation under unchanged isolation.

Unit tests run without Docker. The image tests build tiny throwaway images and need EVALS_DOCKER_TEST=1.
"""
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import evaluate  # noqa: E402

BEAM = ROOT / "problems/cantilever-beam-sizing-stress-verified"
BASE = "python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64"  # the template's


class PreflightGate(unittest.TestCase):
    def test_runtime_isolation_is_unchanged(self):
        self.assertEqual(evaluate.ISOLATION, ["--network", "none", "--cap-drop", "ALL", "--security-opt",
                                              "no-new-privileges", "--pids-limit", "512"])

    def test_preflight_runs_with_the_evaluator_isolation_and_default_user(self):
        done = subprocess.CompletedProcess([], 0, stdout="[]\n", stderr="")
        with patch.object(evaluate.subprocess, "run", return_value=done) as run:
            self.assertEqual(evaluate.workspace_preflight("image"), [])
        command = run.call_args.args[0]
        self.assertEqual(command[:3 + len(evaluate.ISOLATION)], ["docker", "run", "--rm", *evaluate.ISOLATION])
        self.assertNotIn("--cap-add", command)
        self.assertNotIn("-u", command)
        self.assertNotIn("--user", command)

    def test_a_preflight_that_cannot_run_is_a_failure(self):
        broken = subprocess.CompletedProcess([], 127, stdout="", stderr="python3: not found")
        with patch.object(evaluate.subprocess, "run", return_value=broken):
            [failure] = evaluate.workspace_preflight("image")
        self.assertIn("python3: not found", failure)

    def test_build_refuses_an_image_that_fails_the_preflight(self):
        with patch.object(evaluate, "docker", return_value="sha256:x"), \
                patch.object(evaluate, "workspace_preflight", return_value=["cannot reach the workspace /home/user/Desktop"]):
            with self.assertRaises(evaluate.EnvironmentRequirementError) as raised:
                evaluate.build(BEAM)
        self.assertIn("cannot reach the workspace", str(raised.exception))
        self.assertIn("useradd -M", str(raised.exception))
        self.assertIsInstance(raised.exception, ValueError)  # recorded per entry by collection runs, not a crash


@unittest.skipUnless(os.environ.get("EVALS_DOCKER_TEST") == "1", "set EVALS_DOCKER_TEST=1 to use Docker")
class PreflightImages(unittest.TestCase):
    """Real access under the real isolation, for the layouts authors actually write."""

    def image(self, name, lines):
        tag = f"engineering-evals-test/preflight-{name}:local"
        with tempfile.TemporaryDirectory() as ctx:
            (Path(ctx) / "Dockerfile").write_text(f"FROM {BASE}\n" + "\n".join(lines) + "\n")
            subprocess.run(["docker", "build", "-q", "-t", tag, ctx], check=True, capture_output=True)
        self.addCleanup(subprocess.run, ["docker", "image", "rm", "-f", tag], capture_output=True)
        return tag

    def test_template_layout_passes(self):
        self.assertEqual(evaluate.workspace_preflight(self.image("template", ["RUN mkdir -p /home/user/Desktop /logs/verifier"])), [])

    def test_workspace_inside_another_users_private_home_fails_with_the_cause(self):
        tag = self.image("private-home", ["RUN useradd -m -u 1001 user && chmod 0700 /home/user && mkdir -p /home/user/Desktop /logs/verifier"])
        [failure] = evaluate.workspace_preflight(tag)
        self.assertIn("cannot reach the workspace /home/user/Desktop", failure)
        self.assertIn("/home/user is owned by uid 1001 with mode 0700", failure)

    def test_home_without_useradd_m_passes(self):
        self.assertEqual(evaluate.workspace_preflight(
            self.image("no-home", ["RUN useradd -M -u 1001 user && mkdir -p /home/user/Desktop /logs/verifier"])), [])

    def test_workspace_owned_by_another_user_cannot_be_replaced(self):
        tag = self.image("user-owned", ["RUN useradd -m -u 1001 user && chmod 0755 /home/user && mkdir -p /home/user/Desktop /logs/verifier"
                                        " && chown user:user /home/user/Desktop"])
        [failure] = evaluate.workspace_preflight(tag)
        self.assertIn("cannot replace and write the workspace", failure)

    def test_non_empty_workspace_fails(self):
        tag = self.image("non-empty", ["RUN mkdir -p /home/user/Desktop /logs/verifier && touch /home/user/Desktop/left-over"])
        self.assertIn("not empty", evaluate.workspace_preflight(tag)[0])

    def test_non_root_default_user_without_a_writable_result_folder_fails(self):
        tag = self.image("non-root", ["RUN mkdir -p /home/user/Desktop /logs/verifier && chmod 0777 /home/user /home/user/Desktop", "USER 1001"])
        failures = evaluate.workspace_preflight(tag)
        self.assertEqual(len(failures), 1)
        self.assertIn("cannot write the verifier's result folder /logs/verifier", failures[0])

    def test_custom_workspace_from_the_image_environment_is_checked(self):
        tag = self.image("custom", ["ENV EVALUATOR_WORKSPACE=/work", "RUN mkdir -p /work /logs/verifier"])
        self.assertEqual(evaluate.workspace_preflight(tag), [])


if __name__ == "__main__":
    unittest.main()
