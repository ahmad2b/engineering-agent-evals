#!/usr/bin/env bash
# Run an agent on a problem through Harbor, with the settings this project relies on, then sanitise and clean up.
#
#   scripts/run_agent.sh <problem> <agent> [job-name]
#     <problem>  folder name under problems/
#     <agent>    codex | oracle | nop | any other Harbor agent name
#   Environment overrides: MODEL (default openai/gpt-6.2-sol), EFFORT (medium), CODEX_VERSION (0.174.0),
#                          CODEX_CONFIG (scripts/codex-fast.toml: Fast mode, account apps and remote plugins off).
#
# Harbor is only the runner: results come from the problem's own grader (contract v1, docs/result-contract.md), and
# scripts/grade.py grades any submission folder without Harbor.
set -euo pipefail
cd "$(dirname "$0")/.."
problem=${1:?problem}; agent=${2:?agent}; job=${3:-${agent}-${problem}-$(date -u +%Y%m%dT%H%M%SZ)}
[ -d "problems/$problem" ] || { echo "no problems/$problem"; exit 2; }
[ ! -e "runs/$job" ] && [ ! -e "runs/$job.console.txt" ] || { echo "run already exists: $job"; exit 2; }
harbor=${HARBOR:-.venv/bin/harbor}
export HARBOR_TELEMETRY=0                       # Harbor sends telemetry by default
args=(run -p "problems/$problem" -a "$agent" -o runs --job-name "$job" --ek keep_containers=true -y)
identity=$(python3 scripts/evidence.py "problems/$problem")
config_sha256=
if [ "$agent" = codex ]; then
  config=${CODEX_CONFIG:-scripts/codex-fast.toml}
  config_sha256=$(sha256sum "$config" | cut -d' ' -f1)
  export CODEX_FORCE_AUTH_JSON=1                # use the local Codex login (otherwise Harbor passes an empty API key)
  args+=(-m "${MODEL:-openai/gpt-6.2-sol}" --ak "reasoning_effort=${EFFORT:-medium}"
         --ak "version=${CODEX_VERSION:-0.174.0}"   # pre-installed in the agent image; skips Harbor's GitHub-based install
         --ak "config=$config")
fi
echo "running: $harbor ${args[*]}"
status=0
"$harbor" "${args[@]}" </dev/null > "runs/$job.console.txt" 2>&1 || status=$?
tail -n 12 "runs/$job.console.txt"
evidence_status=0
python3 scripts/evidence.py "problems/$problem" "runs/$job" "$identity" "$config_sha256" || evidence_status=$?
python3 scripts/sanitize_run.py "runs/$job" "runs/$job.console.txt"
if (( status || evidence_status )); then exit 1; fi
for r in runs/"$job"/*/verifier/result.json; do
  if [ -f "$r" ]; then python3 scripts/check_result.py "$r"; fi
done
echo "done: runs/$job"
