// Every requirement of a graded run as one compact cell, in declaration order. Counts are stated in words;
// anything that is not a pass is named, so the strip never hides a failure behind a colour.
import type { GraderRecord } from "@/lib/repo";
import { cn } from "@/lib/utils";

const CELL: Record<string, string> = {
  pass: "bg-pass",
  fail: "bg-fail",
  measured: "bg-measured",
  unmeasured: "hatch border border-dashed border-unmeasured",
};

export function RequirementStrip({ g, href }: { g: GraderRecord; href?: (id: string) => string }) {
  const rows = g.requirements.map((r) => {
    const v = g.verdicts.find((x) => x.requirement === r.id);
    return { ...r, verdict: v?.verdict ?? null, conflict: !!v?.conflict };
  });
  const count = (k: string) => rows.filter((r) => (r.verdict ?? "unmeasured") === k).length;
  const attention = rows.filter((r) => r.verdict !== "pass" && r.verdict !== "measured");
  return (
    <div className="min-w-0">
      <ul className="flex flex-wrap gap-1" aria-label="Requirement verdicts">
        {rows.map((r) => {
          const cell = (
            <span
              className={cn("block h-4 w-5 rounded-[3px]", CELL[r.verdict ?? "unmeasured"] ?? "border", r.kind !== "gate" && r.kind !== "reporting" && "opacity-70", r.conflict && "ring-2 ring-fail ring-offset-1 ring-offset-background")}
            />
          );
          const label = `${r.id} (${r.kind}): ${r.verdict ?? "no verdict"}${r.conflict ? ", instruments conflict" : ""}`;
          return (
            <li key={r.id} title={`${label}\n${r.statement}`}>
              {href ? <a href={href(r.id)} aria-label={label} className="block rounded-[3px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">{cell}</a> : <span aria-label={label}>{cell}</span>}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {[
          count("pass") && `${count("pass")} pass`,
          count("fail") && `${count("fail")} fail`,
          count("unmeasured") && `${count("unmeasured")} unmeasured`,
          count("measured") && `${count("measured")} objective measured`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {attention.length ? (
        <ul className="mt-1.5 space-y-0.5 text-xs">
          {attention.map((r) => (
            <li key={r.id} className="flex gap-2">
              <span className={cn("shrink-0 font-medium", r.verdict === "fail" ? "text-fail" : "text-unmeasured")}>{r.verdict ?? "no verdict"}</span>
              <span className="min-w-0 text-muted-foreground">
                <span className="font-mono text-foreground">{r.id}</span> {r.statement}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
