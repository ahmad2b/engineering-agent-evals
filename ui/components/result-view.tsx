import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CheckGroups, GateMarks, OtherReadings } from "@/components/evaluation-report";
import { EvaluationTrust, VerificationFacts, headline, reviewLink } from "@/components/workspace-evidence";
import { checksOf, uncited } from "@/lib/checks";
import type { GraderRecord } from "@/lib/repo";
import { fileHref } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { evaluationOf, verificationOf } from "@/lib/workspace";

/**
 * One graded result, read the same wherever it lives (a workspace evaluation or a run inside a collection): the
 * verdict said once, every check once, what is out of scope, other readings, and how it was graded, collapsed.
 */

export function ResultBanner({ result }: { result: GraderRecord }) {
  const checks = checksOf(result);
  const gates = checks.filter((c) => c.kind === "gate");
  const failed = gates.filter((c) => c.verdict === "fail").length;
  const unmeasured = gates.filter((c) => c.verdict !== "pass" && c.verdict !== "fail").length;
  return (
    <section aria-label="Result" className={cn("mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-l-4 px-5 py-4",
      failed ? "border-l-fail" : unmeasured ? "border-l-unmeasured" : "border-l-pass")}>
      <div>
        <p className="text-base font-semibold">{headline(result)}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {gates.length - failed - unmeasured} of {gates.length} must-pass checks pass{failed ? ` · ${failed} failed` : ""}{unmeasured ? ` · ${unmeasured} not measured` : ""}
        </p>
      </div>
      <GateMarks checks={checks} />
    </section>
  );
}

export function ResultChecks({ result }: { result: GraderRecord }) {
  const extra = uncited(result);
  return (
    <section className="mt-12">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight">Checks</h2>
        <span className="text-xs text-muted-foreground">Bars show how much of each tolerance or limit the work used (the line is the limit); ranges show where the value sits.</span>
      </div>
      <CheckGroups checks={checksOf(result)} />
      {result.not_measured?.length ? (
        <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Not covered by this evaluation:</span>
          {result.not_measured.map((n) => <span key={n} className="rounded-md border border-dashed px-2 py-0.5 text-xs">{n}</span>)}
        </div>
      ) : null}
      <div className="mt-6"><OtherReadings measurements={extra.measurements} references={extra.references} /></div>
    </section>
  );
}

/** Who checked it, qualification and identities, collapsed; `children` adds what the caller knows (command, folder). */
export function GradingDetails({ result, resultRef, hint, children }: { result?: GraderRecord | null; resultRef?: string | null; hint?: string; children?: React.ReactNode }) {
  const evaluation = result ? evaluationOf(result) : null;
  return (
    <details className="group mt-12 rounded-lg border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm marker:hidden hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
        <span className="font-medium">How this was graded</span>
        <span className="text-muted-foreground">· {hint ?? "who checked it, qualification and identities"}</span>
      </summary>
      <div className="border-t px-4 pb-5">
        {result ? <>
          {evaluation?.statement ? <p className="mt-4 max-w-[90ch] text-sm text-muted-foreground">{evaluation.statement}</p> : null}
          <VerificationFacts v={verificationOf(result)} />
          {evaluation ? <EvaluationTrust evaluation={evaluation} result={result} /> : null}
          {resultRef ? <p className="mt-4"><Link href={fileHref(resultRef)} className={reviewLink}>Open the result record (JSON)</Link></p> : null}
        </> : null}
        {children}
      </div>
    </details>
  );
}
