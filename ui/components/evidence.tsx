// Primitives for evaluation evidence. Requirements, measurements and verdicts each have their own look:
// requirements are prose, measurements are mono numbers with their instrument, verdicts are the only coloured element.
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileEntry } from "@/lib/repo";
import { fileHref, type Outcome } from "@/lib/summary";

const VERDICT: Record<string, string> = {
  pass: "bg-pass-bg text-pass",
  fail: "bg-fail-bg text-fail",
  measured: "bg-measured-bg text-measured",
  unmeasured: "hatch border border-dashed border-unmeasured text-unmeasured",
};

/** A verdict exactly as recorded. A missing verdict renders as "no verdict", never as a pass or a 0. */
export function Verdict({ v, compact, className }: { v?: string | null; compact?: boolean; className?: string }) {
  const label = v ?? "no verdict";
  const short = compact ? ({ unmeasured: "unm.", measured: "meas.", "no verdict": "—" } as Record<string, string>)[label] : undefined;
  return (
    <span
      title={short ? label : undefined}
      className={cn(
        "inline-flex h-5 items-center rounded-sm px-1.5 text-xs font-medium whitespace-nowrap",
        VERDICT[v ?? "unmeasured"] ?? "border text-muted-foreground",
        className,
      )}
    >
      {short ?? label}
    </span>
  );
}

export function Conflict({ title = "Instruments disagree on this requirement" }: { title?: string }) {
  return (
    <span title={title} className="inline-flex items-center gap-1 text-xs font-medium text-fail">
      <TriangleAlert className="size-3" aria-hidden="true" />
      conflict
    </span>
  );
}

export function Kind({ k }: { k: string }) {
  return <span className="text-xs text-muted-foreground">{k}</span>;
}

/** Where a requirement comes from: the original problem, or a named change in a derived version. */
export function Origin({ o }: { o?: string }) {
  if (!o) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className={cn("font-mono text-xs", o === "original" ? "text-muted-foreground" : "text-lineage")}>{o}</span>
  );
}

export function OutcomeLabel({ o, className }: { o: Outcome; className?: string }) {
  const tone = {
    pass: "text-pass",
    fail: "text-fail",
    incomplete: "text-unmeasured",
    "no-record": "text-unmeasured",
    "launch-failed": "text-muted-foreground",
  }[o.kind];
  const dot = {
    pass: "bg-pass",
    fail: "bg-fail",
    incomplete: "border border-dashed border-unmeasured",
    "no-record": "border border-dashed border-unmeasured",
    "launch-failed": "border border-muted-foreground",
  }[o.kind];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", tone, className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />
      {o.label}
    </span>
  );
}

export function SectionTitle({
  id,
  children,
  count,
  aside,
}: {
  id: string;
  children: React.ReactNode;
  count?: number;
  aside?: React.ReactNode;
}) {
  return (
    <div className="mt-10 mb-3 flex items-baseline gap-3 border-b pb-2">
      <h2 id={id} className="text-base font-semibold tracking-tight">
        <a href={`#${id}`} className="hover:underline">
          {children}
        </a>
      </h2>
      {count !== undefined ? <span className="font-mono text-xs text-muted-foreground tabular-nums">{count}</span> : null}
      {aside ? <div className="ml-auto text-sm text-muted-foreground">{aside}</div> : null}
    </div>
  );
}

export function FileList({ files, tag }: { files: FileEntry[]; tag?: (f: FileEntry) => React.ReactNode }) {
  if (!files.length) return <p className="text-sm text-muted-foreground">No files.</p>;
  return (
    <ul className="divide-y rounded-md border">
      {files.map((f) => (
        <li key={f.rel} className="flex min-w-0 items-center gap-3 px-3 py-1.5 text-sm">
          <Link href={fileHref(f.rel)} className="min-w-0 truncate font-mono text-[13px] hover:underline">
            {f.name}
          </Link>
          {tag ? <span className="shrink-0">{tag(f)}</span> : null}
          <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{bytes(f.size)}</span>
        </li>
      ))}
    </ul>
  );
}

export function bytes(n: number) {
  if (n >= 1 << 20) return `${(n / (1 << 20)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

export function Callout({ tone = "warn", children }: { tone?: "warn" | "info"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        tone === "warn" ? "border-unmeasured/40 bg-unmeasured-bg/60" : "bg-muted/50",
      )}
    >
      {children}
    </div>
  );
}

export function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[12.5px]">{children}</code>;
}
