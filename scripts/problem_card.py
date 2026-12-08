"""Summarize a problem's checked-in declarations and observed control coverage."""
import argparse
import ast
import os
import sys
import tomllib
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote

from lint_problem import ROOT, collect_fixtures, qualification_issues, read_object, validate_instance


def instruments_and_references(tests):
    instruments, refs = set(), set()
    for file in sorted(tests.glob("*.py")):
        if file.name == "evalkit.py":
            continue
        for node in ast.walk(ast.parse(file.read_text())):
            if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Attribute):
                continue
            if node.func.attr == "measure":
                value = node.args[4] if len(node.args) > 4 else next(
                    (kw.value for kw in node.keywords if kw.arg == "instrument"), None)
                if isinstance(value, ast.Constant) and isinstance(value.value, str):
                    instruments.add(value.value)
            if node.func.attr == "reference":
                value = node.args[4] if len(node.args) > 4 else next(
                    (kw.value for kw in node.keywords if kw.arg == "kind"), None)
                if isinstance(value, ast.Constant) and isinstance(value.value, str):
                    refs.add(value.value)
    return sorted(instruments), sorted(refs)


def code_list(items):
    return ", ".join(f"`{item}`" for item in items) or "None recorded."


def render(problem, output_dir=None, caller_entries=()):
    def link(label, target):
        return f"[{label}]({quote(os.path.relpath(target, output_dir))})" if output_dir is not None else label

    tests = problem / "tests"
    task = tomllib.loads((problem / "task.toml").read_text())
    metadata = task["metadata"]
    reqs = read_object(tests / "requirements.json")
    fixtures = collect_fixtures(problem)
    record_file = problem / "controls/results.json"
    record = read_object(record_file) if record_file.is_file() else None
    instruments, references = instruments_and_references(tests)
    lines = [
        f"# {problem.name}",
        "",
        str(task["task"]["description"]),
        "",
        f"Version **{metadata['version']}** · Family `{metadata['family']}` · Split `{metadata['split']}`",
        "",
        f"Read the {link('problem instruction', problem / 'instruction.md')} and "
        f"{link('requirement definitions', tests / 'requirements.json')} for the exact formats and limits.",
        "",
        "## Requirements",
    ]
    by_kind = defaultdict(list)
    for requirement in reqs["requirements"]:
        by_kind[requirement["kind"]].append(requirement)
    for kind, requirements in by_kind.items():
        lines.extend(["", f"### {kind.title()}", ""])
        for req in requirements:
            lines.append(f"- `{req['id']}` — {req['statement']}")
    lines.extend(["", "## Instruments and references", "",
                  "Labels read from literal measurement and reference calls in the verifier source. "
                  "An individual result identifies the instruments and references it used.", "",
                  *[f"- {instrument}" for instrument in instruments],
                  "", f"Reference kinds: {code_list(references)}", "", "## Inputs and qualification", ""])
    declaration = None
    if (tests / "instance.json").is_file():
        declaration, base = validate_instance(tests)
        lines.extend(["Caller inputs are accepted. A supplied instance must include each required input.",
                      "", "| Input | Unit | Required | Base | Allowed bounds |", "| --- | --- | --- | --- | --- |"])
        for name, rule in declaration["inputs"].items():
            terms = [f"{op} {rule[key]}" for key, op in (("min", "≥"), ("exclusive_min", ">"),
                     ("max", "≤"), ("exclusive_max", "<")) if key in rule]
            lines.append(f"| `{name}` | {rule.get('unit', '—')} | {'yes' if rule.get('required', True) else 'no'} "
                         f"| {base[name]} | {', '.join(terms) or '—'} |")
    else:
        lines.append("Uses the problem's fixed inputs. The evaluator accepts no caller input fields.")
    instances = (record or {}).get("instances", [])
    issues = qualification_issues(problem, fixtures, record)
    lines.extend(["", f"Declared control cases: {len(fixtures)}."])
    if record:
        lines.extend(["", f"Recorded controls: {link('results.json', record_file)} · {record.get('date_utc', 'date unavailable')}.",
                      "", f"Recorded current cases with expected outcomes: "
                      f"{sum(bool(row.get('current') and row.get('ok')) for row in record.get('cases', []))}.",
                      "", f"Gaps in declared failing controls: {code_list(record.get('uncovered_requirements', []))}",
                      "", f"Gaps in recorded successful failing controls: {code_list(record.get('unverified_requirements', []))}"])
    if issues:
        lines.extend(["", "**Run controls for this checkout to refresh the evidence.**", "",
                      *[f"- {issue}" for issue in issues]])
    if instances:
        lines.extend(["", "| Exact recorded instance | Inputs | Cases | Coverage |", "| --- | --- | --- | --- |"])
        for instance in instances:
            inputs = instance.get("inputs") or {}
            qualifier = "Complete" if instance["all_ok"] and not instance["unverified_requirements"] else "Incomplete"
            description = ", ".join(f"{key}={value:g}" for key, value in inputs.items()) or "Fixed problem inputs"
            lines.append(f"| {('Caller' if instance.get('supplied') else 'Problem')} "
                         f"`{instance['parameters_sha256'][:12]}` | {description} | {instance['cases']} | {qualifier} |")
    if declaration and instances:
        complete = [i["inputs"] for i in instances if i.get("all_ok") and i.get("unverified_requirements") == []]
        if complete:
            lines.extend(["", "Recorded per-input span across complete cases. A different combination inside these bounds "
                              "has no exact qualification from these cases.", ""])
            for name, rule in declaration["inputs"].items():
                values = [i[name] for i in complete]
                lines.append(f"- `{name}`: {min(values):g} to {max(values):g} {rule.get('unit', '')}".rstrip())
        for item in caller_entries:
            inputs = item["inputs"]
            if isinstance(inputs, dict):
                lines.extend(["", f"Starter entry `{item['id']}` supplies " +
                              ", ".join(f"`{name}={value:g}`" for name, value in inputs.items()) + "."])
    lines.extend(["", "## Known limits", "", metadata.get("known_limits", "No additional limits declared."),
                  "", *[f"- Outside measurement scope: {item}" for item in reqs.get("not_measured", [])], "",
                  "## Provenance and licence", "", f"- Source: {metadata['source']}",
                  f"- Source licence as declared in the package: {metadata['source_license']}"])
    if metadata.get("parent"):
        lines.append(f"- Parent: `{metadata['parent']}`")
    lines.extend(["", "## Evaluate a submission", "",
                  f"Pass the problem directory and your submitted work folder to the "
                  f"{link('evaluation quickstart', ROOT / 'docs/adopter/README.md')}. Read the verdicts, measurements "
                  "and qualification in the result before deciding how to use it.", ""])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    select = parser.add_mutually_exclusive_group(required=True)
    select.add_argument("--starter", action="store_true", help="generate cards from the starter manifest")
    select.add_argument("--problem", type=Path)
    parser.add_argument("--output-dir", type=Path, help="write one Markdown file per problem; omit for stdout")
    args = parser.parse_args()
    targets = defaultdict(list)
    if args.starter:
        manifest = ROOT / "collections/starter/collection.json"
        for item in read_object(manifest)["entries"]:
            entries = targets[(manifest.parent / item["problem"]).resolve()]
            if item.get("inputs"):
                entries.append(item)
    else:
        targets[args.problem.resolve()] = []
    if args.output_dir:
        args.output_dir.mkdir(parents=True, exist_ok=True)
    for problem, items in sorted(targets.items()):
        try:
            content = render(problem, args.output_dir, items)
        except (ValueError, OSError, SyntaxError, KeyError, TypeError, AttributeError) as exc:
            parser.exit(1, f"{problem.name}: cannot generate card: {exc}\n")
        if args.output_dir:
            (args.output_dir / f"{problem.name}.md").write_text(content)
            print(f"Generated {problem.name}.md")
        else:
            sys.stdout.write(content)


if __name__ == "__main__":
    main()
