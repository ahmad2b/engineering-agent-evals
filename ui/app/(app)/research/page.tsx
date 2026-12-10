import path from "node:path";
import fs from "node:fs";
import { ROOT } from "@/lib/sources";
import Link from "next/link";
import { CornerDownRight } from "lucide-react";
import { allGradings, allProblems, allTrials, families } from "@/lib/repo";
import { controlsSummary, outcome, trialHref } from "@/lib/summary";
import { OutcomeLabel, Verdict } from "@/components/evidence";

export const metadata = { title: "Problem versions" };

/**
 * Why each version exists: one plain sentence in the problem's own lineage.md, next to its task.toml. Kept outside
 * task.toml on purpose: task.toml is part of the problem's identity, and editing it would invalidate qualification.
 */
function lineage(name: string) {
  const file = path.join(ROOT, "problems", name, "lineage.md");
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : null;
}

export default function ResearchPage() {
  const problems = allProblems();
  // Gradings count under the problem they were graded against; ungraded launches under their own problem.
  const trials = [...allGradings(), ...allTrials().filter((t) => !t.grader)];
  const fams = families(problems);

  if (!problems.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No problems found in <code>problems/</code>. Set <code>EVALS_ROOT</code> to the repository root.
      </p>
    );
  }

  return (
    <>
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Problem versions</h1>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {problems.length} problems in {fams.length} families
        </span>
      </div>
      <p className="-mt-3 mb-6 max-w-[72ch] text-sm text-muted-foreground">
        How each problem came to be: originals kept as evidence, and each derived version with why it was made.{" "}
        <Link href="/runs" className="underline underline-offset-4">Runs</Link> and{" "}
        <Link href="/compare" className="underline underline-offset-4">Compare</Link> cover the trials. The curated problems are on the{" "}
        <Link href="/problems" className="underline underline-offset-4">Problems</Link> page.
      </p>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[880px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="px-3 py-2 font-medium">Problem</th>
              <th className="px-3 py-2 font-medium">Requirements</th>
              <th className="px-3 py-2 font-medium">Grader controls</th>
              <th className="px-3 py-2 font-medium">Latest run</th>
            </tr>
          </thead>
          {fams.map(({ family, members }) => (
            <tbody key={family} className="border-b last:border-b-0">
              <tr className="bg-muted/40">
                <th colSpan={4} scope="rowgroup" className="px-3 py-1.5 text-left text-xs font-medium">
                  <span className="text-foreground">{family}</span>
                  <span className="text-muted-foreground"> · {members[0].metadata.split ?? "split unrecorded"}</span>
                  <Link href={`/compare?family=${family}`} className="float-right text-muted-foreground hover:text-foreground hover:underline">
                    Compare runs
                  </Link>
                </th>
              </tr>
              {members.map((p) => {
                const runs = trials.filter((t) => t.problem === p.name);
                const graded = runs.filter((t) => t.grader);
                const latest = graded[0];
                const ctl = controlsSummary(p);
                const kinds = (p.requirements ?? []).reduce<Record<string, number>>(
                  (a, r) => ({ ...a, [r.kind]: (a[r.kind] ?? 0) + 1 }),
                  {},
                );
                return (
                  <tr key={p.name} className="border-t align-top hover:bg-muted/30">
                    <td className="px-3 py-2.5">
                      <div className="flex items-start gap-1.5">
                        {p.parent ? <CornerDownRight className="mt-0.5 size-3.5 shrink-0 text-lineage" aria-label="derived version" /> : null}
                        <div className="min-w-0">
                          <Link href={`/problems/${p.name}`} className="font-mono text-[13px] font-medium hover:underline">
                            {p.name}
                          </Link>
                          <p className="mt-0.5 max-w-[60ch] text-pretty text-muted-foreground">{lineage(p.name) ?? p.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {p.requirements ? (
                        <>
                          <span className="tabular-nums">{p.requirements.length}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            · {Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(", ")}
                          </span>
                          {p.changes.length ? (
                            <div className="text-xs text-lineage">{p.changes.length} changed from parent</div>
                          ) : null}
                        </>
                      ) : (
                        <Verdict v="unmeasured" />
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {ctl.total === 0 ? (
                        <span className="text-muted-foreground">none</span>
                      ) : ctl.run === 0 ? (
                        <span className="text-unmeasured">{ctl.total} cases, not run</span>
                      ) : (
                        <span className={ctl.ok === ctl.total ? "text-pass" : "text-fail"}>
                          <span className="tabular-nums">
                            {ctl.ok}/{ctl.total}
                          </span>{" "}
                          as designed
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {latest ? (
                        <>
                          <OutcomeLabel o={outcome(latest)} />
                          <div className="text-xs text-muted-foreground">
                            <Link href={trialHref(latest)} className="font-mono hover:underline">
                              {latest.job}
                            </Link>
                            {graded.length > 1 ? ` · ${graded.length} graded runs` : null}
                            {runs.length > graded.length ? ` · ${runs.length - graded.length} failed launches` : null}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">
                          No graded runs{runs.length ? ` · ${runs.length} failed launches` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}
