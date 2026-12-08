// Neutral labels for what something is (never how it performed: verdicts own the state colours).
import { cn } from "@/lib/utils";
import { KIND_HELP, KIND_LABEL, type ProblemKind } from "@/lib/presentation";
import { ORIGIN_LABEL, type Origin } from "@/lib/results";

export function Tag({ children, title, className }: { children: React.ReactNode; title?: string; className?: string }) {
  return <span title={title} className={cn("inline-flex h-5 shrink-0 items-center rounded-sm border px-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground", className)}>{children}</span>;
}

export function KindTag({ kind }: { kind: ProblemKind }) {
  return <Tag title={KIND_HELP[kind]}>{KIND_LABEL[kind]}</Tag>;
}

const ORIGIN_HELP: Record<Origin, string> = {
  own: "Work you evaluated: from your system, a person or another application",
  example: "Prepared example work from the problem's qualification controls",
  historical: "A recorded run of a real AI agent, kept for reference",
};

export function OriginTag({ origin }: { origin: Origin }) {
  return <Tag title={ORIGIN_HELP[origin]} className={origin === "own" ? "border-foreground/30 text-foreground" : undefined}>{ORIGIN_LABEL[origin]}</Tag>;
}

/** Page heading with an optional eyebrow, a description and actions on the right. */
export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 max-w-[80ch]">
        {eyebrow ? <div className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {children ? <div className="mt-2 text-[15px] text-pretty text-muted-foreground">{children}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
