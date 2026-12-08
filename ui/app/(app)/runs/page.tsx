import type { Metadata } from "next";
import Link from "next/link";
import { allTrials, type Trial } from "@/lib/repo";
import { duration, fmtDate, outcome, tokens, trialHref } from "@/lib/summary";
import { OutcomeLabel } from "@/components/evidence";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Runs" };

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams;
  const all = allTrials().filter((t) => !problem || t.problem === problem);
  const graded = all.filter((t) => t.grader);
  const failed = all.filter((t) => !t.grader);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Runs</h1>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {graded.length} graded · {failed.length} did not reach the task
        </span>
        {problem ? (
          <span className="text-sm">
            for <span className="font-mono">{problem}</span> ·{" "}
            <Link href="/runs" className="text-muted-foreground hover:text-foreground hover:underline">Show all</Link>
          </span>
        ) : null}
      </div>

      {all.length === 0 ? (
        <p className="text-sm text-muted-foreground">No run records in <code>runs/</code>.</p>
      ) : (
        <form action="/compare" method="get">
          <RunTable trials={graded} selectable />
          <div className="mt-3 flex items-center gap-3">
            <Button type="submit" variant="outline">Compare Selected</Button>
            <span className="text-sm text-muted-foreground">Pick two or more runs, from one problem or across a family.</span>
          </div>
          {failed.length ? (
            <details className="mt-8">
              <summary className="cursor-pointer text-sm text-muted-foreground select-none hover:text-foreground">
                {failed.length} runs that did not reach the task (harness evidence)
              </summary>
              <div className="mt-3"><RunTable trials={failed} /></div>
            </details>
          ) : null}
        </form>
      )}
    </>
  );
}

function RunTable({ trials, selectable }: { trials: Trial[]; selectable?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b">
            {selectable ? <th className="w-8 px-3 py-2"><span className="sr-only">Select</span></th> : null}
            <th className="px-3 py-2 font-medium">Job</th>
            <th className="px-3 py-2 font-medium">Problem</th>
            <th className="px-3 py-2 font-medium">System</th>
            <th className="px-3 py-2 font-medium">Started</th>
            <th className="px-3 py-2 text-right font-medium">Agent time</th>
            <th className="px-3 py-2 text-right font-medium">Tokens in / out</th>
            <th className="px-3 py-2 font-medium">Outcome</th>
          </tr>
        </thead>
        <tbody>
          {trials.map((t) => {
            const id = `${t.job}/${t.trial}`;
            return (
              <tr key={id} className="border-t hover:bg-muted/30">
                {selectable ? (
                  <td className="px-3 py-2">
                    <input type="checkbox" name="run" value={id} id={`sel-${id}`} aria-label={`Select ${t.job}`} className="size-4 accent-foreground" />
                  </td>
                ) : null}
                <td className="px-3 py-2"><Link href={trialHref(t)} className="font-mono text-[13px] hover:underline">{t.job}</Link></td>
                <td className="px-3 py-2"><Link href={`/problems/${t.problem}`} className="font-mono text-[13px] text-muted-foreground hover:text-foreground hover:underline">{t.problem}</Link></td>
                <td className="px-3 py-2 whitespace-nowrap">{t.agent} <span className="text-muted-foreground">{t.model?.split("/").pop()}</span></td>
                <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{fmtDate(t.startedAt)}</td>
                <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{duration(t.agentSeconds)}</td>
                <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">{t.tokens?.input !== undefined ? `${tokens(t.tokens.input)} / ${tokens(t.tokens.output)}` : "—"}</td>
                <td className="px-3 py-2"><OutcomeLabel o={outcome(t)} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
