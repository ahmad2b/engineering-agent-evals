# M1b-2 review evidence

From the checkout root, reproduce the data with Docker, Buildx and Python 3 available. This replays checked-in outputs through the evaluator and collection commands without model calls.

```sh
fixture="$(mktemp -d)/workspace-data"
bash ui/evidence/setup.sh "$fixture"
cd ui
npm ci
npm run lint
npm run build
EVALS_CONFIG="$fixture/workspace.json" npm run start -- --hostname 127.0.0.1
```

The generated configuration uses relative paths. Both roots are outside the repository.

```json
{
  "roots": { "team": "./team", "orders": "./orders" },
  "collections": { "private": "./team/candidate.json" },
  "results": { "orders": "./orders" }
}
```

Open Workspace and select **Private design reviews**. Open the candidate run, then an evaluated entry and its result. Open **revised-load** for the per-instance controls and **Review Comparison** for the saved comparison. Reverse the run selection to see the side-by-side fallback. On the Workspace home, open **SO-1055/evaluation.json** or enter **@orders/Filter-QA/evaluation.json** in the result field.

| Evidence | What to look for |
| --- | --- |
| [Private collection](private-collection.png) and [candidate run](private-run.png) | Tags, qualification, saved comparisons, missing output, per-tag counts and run conditions |
| [Qualification controls](qualification-controls.png) | Exact 60 N instance, tested inputs, case counts and coverage |
| [Recorded comparison](private-comparison.png) and [comparison JSON](comparison.json) | Regression, improvement, mismatched instance and differing model condition |
| [Standalone order](standalone-order.png) | Empty work leaves gates unmeasured, 55 N falls within the qualified range, and input source and execution evidence are visible |
| [Standalone electrical result](antialias-generic.png) | All 13 recorded verdicts and the readings, instruments and limits in the generic view |

For an escape check, create a symlink in the configured team root pointing to the synthetic inputs file outside both roots. With the server running, these requests should return HTTP 404.

```sh
ln -s ../inputs.json "$fixture/team/outside.json"
for ref in /etc/passwd @team/../inputs.json @team/outside.json; do
  curl -sS -o /dev/null -w '%{http_code}\n' --get \
    --data-urlencode "path=$ref" http://127.0.0.1:3000/api/file
  curl -sS -o /dev/null -w '%{http_code}\n' --get \
    --data-urlencode "file=$ref" http://127.0.0.1:3000/workspace/result
done
```

The file preview at `/file?path=…` returns a page explaining that the path is unreadable. The positive control `/api/file?path=%40orders%2FSO-1055%2Fevaluation.json` returns HTTP 200.
