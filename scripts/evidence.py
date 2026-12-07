"""Content identity and Docker evidence for the local grading entry points."""

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shared"))
from evalkit import tree_sha256  # noqa: E402


def problem_identity(problem):
    files = {name: hashlib.sha256((problem / name).read_bytes()).hexdigest()
             for name in ("task.toml", "instruction.md")}
    files.update({name: tree_sha256(problem / name, ignore_cache=True)
                  for name in ("environment", "solution", "tests")})
    return {"name": problem.name, "files": files}


def runtime_fingerprints(images):
    """Compare image layers and runtime defaults independently of the Compose project label."""
    unique = dict.fromkeys(images.values())
    if not unique:
        return {}
    inspected = subprocess.check_output(["docker", "image", "inspect", *unique], text=True)
    hashes = {}
    for image in json.loads(inspected):
        config = image["Config"]
        if config.get("Labels"):
            config["Labels"].pop("com.docker.compose.project", None)
        data = {"os": image["Os"], "arch": image["Architecture"], "layers": image["RootFS"], "config": config}
        hashes[image["Id"]] = hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()
    return {service: hashes[image] for service, image in images.items()}


def record_trials(job, identity, config_sha256):
    """Bind each Harbor trial to its actual Compose containers, then remove them."""
    candidates = subprocess.run(
        ["docker", "ps", "-aq", "--filter", "label=com.docker.compose.project"], check=True,
        capture_output=True, text=True,
    ).stdout.split()
    containers = []
    if candidates:
        # Fetch labels and image IDs only. Agent containers may have credentials in Env.
        inspected = subprocess.run(
            ["docker", "inspect", "--format", "{{json .Id}} {{json .Image}} {{json .Config.Labels}}", *candidates],
            check=True, capture_output=True, text=True,
        ).stdout.splitlines()
        for line in inspected:
            container, image, labels = (json.loads(part) for part in line.split(" ", 2))
            containers.append((container, image, labels))
    found = False
    errors = []
    for trial in sorted(p.parent for p in job.glob("*/config.json")):
        verifier = f"{trial.name}__verifier__trial"
        # Harbor 0.28 names the single-step verifier "trial" and limits its session ID to 63 characters.
        if len(verifier) > 63:
            suffix = "__" + hashlib.sha1(verifier.encode()).hexdigest()[:8]
            verifier = verifier[:63 - len(suffix)].rstrip("-._") + suffix
        projects = {re.sub(r"[^a-z0-9_-]", "-", session.lower()): phase
                    for session, phase in ((f"{trial.name}__env", "agent"), (verifier, "verifier"))}
        images = {}
        owned = []
        for container, image, labels in containers:
            name = labels.get("com.docker.compose.project", "")
            if name not in projects:
                continue
            owned.append(container)
            images[f"{projects[name]}/{labels.get('com.docker.compose.service', '')}"] = image
        out = trial / "execution.json"
        out.write_text(json.dumps({"problem": identity, "codex_config_sha256": config_sha256 or None,
                                  "images": images, "image_runtime_sha256": runtime_fingerprints(images)}, indent=2) + "\n")
        result = trial / "verifier" / "result.json"
        if result.is_file():
            found = True
            data = json.loads(result.read_text())
            if data.get("grader", {}).get("inputs_sha256") != identity["files"]["tests"]:
                errors.append(f"{trial.name}: grader inputs differ from the recorded task")
            artifacts = trial / "artifacts" / "workspace"
            if artifacts.is_dir() and tree_sha256(artifacts) != data.get("submission_sha256"):
                errors.append(f"{trial.name}: saved workspace differs from the graded submission")
            if not {"agent/main", "verifier/main"} <= images.keys():
                errors.append(f"{trial.name}: missing Docker image evidence")
        if owned:
            subprocess.run(["docker", "rm", "-v", *owned], check=True, capture_output=True, text=True)
            for name in projects:
                network = subprocess.run(
                    ["docker", "network", "ls", "-q", "--filter", f"label=com.docker.compose.project={name}"],
                    check=True, capture_output=True, text=True,
                ).stdout.split()
                if network:
                    subprocess.run(["docker", "network", "rm", *network], check=True, capture_output=True, text=True)
    if errors:
        sys.exit("\n".join(errors))
    return found


if __name__ == "__main__":
    problem = Path(sys.argv[1]).resolve()
    if len(sys.argv) == 2:
        print(json.dumps(problem_identity(problem)))
    else:
        job = Path(sys.argv[2])
        before = json.loads(sys.argv[3])
        found = record_trials(job, before, sys.argv[4])
        if problem_identity(problem) != before:
            sys.exit("problem changed during execution")
        sys.exit(0 if found else "no graded trial")
